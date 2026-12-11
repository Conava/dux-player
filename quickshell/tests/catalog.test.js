// node quickshell/tests/catalog.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const source = fs.readFileSync(path.join(__dirname, "../Services/Catalog.js"), "utf8").replace(".pragma library", "");
const C = new Function(source + "; return { trackPositions, sortBy, suffixDurations, diff, singleMove, navEntries, forceNav, pageTargets, setPinned, track, album, filterText, browsable, sortSignature, shape, groupLabel, contextOf, fold, naturalCompare, searchScore, mergeRanked, genreKeys, genreList };")();

function apply(list, edit) {
    const out = list.slice();
    if (!edit)
        return out;
    if (edit.move) {
        const [from, to] = edit.move;
        out.splice(to, 0, out.splice(from, 1)[0]);
        return out;
    }
    out.splice(edit.at, edit.remove, ...edit.insert);
    return out;
}

// diff: every edit reproduces the target; single moves come out as moves
const cases = [
    [["a", "b", "c"], ["a", "b", "c"], null],
    [["a", "b", "c", "d"], ["a", "c", "d", "b"], "move"],
    [["a", "b", "c", "d"], ["d", "a", "b", "c"], "move"],
    [["a", "b", "c"], ["a", "c"], "replace"],
    [["a", "c"], ["a", "b", "c"], "replace"],
    [["a", "b", "c"], ["c", "b", "a"], "replace"],
    [[], ["a", "b"], "replace"],
    [["a", "b"], [], "replace"],
    [["a", "b"], ["b", "a"], "move"]
];
for (const [from, to, kind] of cases) {
    const edit = C.diff(from, to);
    assert.deepStrictEqual(apply(from, edit), to, JSON.stringify([from, to]));
    assert.strictEqual(edit === null ? null : edit.move ? "move" : "replace", kind, JSON.stringify([from, to]));
}


// sortBy: numbers numerically, strings naturally, ties by label (naturally, and not flipped by descending)
const items = [{
        "n": 10,
        "s": "b"
    }, {
        "n": 9,
        "s": "a"
    }, {
        "n": 10,
        "s": "a"
    }];
assert.deepStrictEqual(C.sortBy(items, i => i.n, i => i.s, false).map(i => i.n + i.s), ["9a", "10a", "10b"]);
assert.deepStrictEqual(C.sortBy(items, i => i.s, i => String(i.n), true).map(i => i.n + i.s), ["10b", "9a", "10a"]);

assert.deepStrictEqual(C.suffixDurations([{
        "d": 1
    }, {
        "d": 2
    }, {}], i => i.d), [3, 2, 0, 0]);
assert.deepStrictEqual(C.singleMove([0, 2, 3, 1]), {
    "from": 1,
    "to": 3
});
// navigation: every page gets a place; unpin and pin again keeps the entry's place
const nav = C.navEntries([], ["home", "albums", "genres"], ["home", "albums"]);
assert.deepStrictEqual(nav.map(e => e.target + (e.hidden ? "-" : "")), ["home", "albums", "genres-"]);
let pinned = C.setPinned(C.setPinned(nav, "playlist", "p1", true), "page", "genres", true);
pinned = C.setPinned(pinned, "page", "home", false);
assert.strictEqual(pinned[0].hidden, true);
pinned = C.setPinned(pinned, "page", "home", true);
assert.deepStrictEqual(pinned.map(e => e.target + (e.hidden ? "-" : "")), ["home", "albums", "genres", "p1"]);
assert.deepStrictEqual(C.navEntries([{"kind": "page", "target": "albums"}], ["home", "albums"], ["home"]).map(e => e.target + (e.hidden ? "-" : "")), ["albums", "home-"]);
// a stored list from before the Search page gets it appended, hidden
const upgraded = C.navEntries([{"kind": "page", "target": "home"}], C.pageTargets, ["home"]);
assert.deepStrictEqual(upgraded.filter(e => e.target === "search").map(e => e.hidden), [true]);
// the Library entry joins a stored list hidden and isn't in the default navigation
assert.deepStrictEqual(upgraded.filter(e => e.target === "collection").map(e => e.hidden), [true]);
assert.ok(C.pageTargets.indexOf("collection") > C.pageTargets.indexOf("artists"));
// title bars off: Search can't be hidden and Settings closes the list; on, and the stored list is untouched
const stored = C.navEntries([{"kind": "page", "target": "home"}, {"kind": "page", "target": "search", "hidden": true}], ["home", "search"], ["home"]);
const shownOf = list => list.filter(e => !e.hidden).map(e => e.kind + ":" + e.target);
assert.deepStrictEqual(shownOf(C.forceNav(stored, false)), ["page:home"]);
assert.deepStrictEqual(shownOf(C.forceNav(stored, true)), ["page:home", "page:search", "settings:"]);
assert.strictEqual(stored[1].hidden, true);
// artists: the daemon's list with library-scoped ids, else the single artist; no page without an id
const artistsOf = t => C.track(Object.assign({"library": "l", "id": "t"}, t)).artists;
assert.deepStrictEqual(artistsOf({"artist": "A • B", "artistId": "a", "artists": [{"id": "a", "name": "A"}, {"id": "", "name": "B"}]}), [{"id": "l:a", "name": "A"}, {"id": "", "name": "B"}]);
assert.deepStrictEqual(artistsOf({"artist": "A", "artistId": "a"}), [{"id": "l:a", "name": "A"}]);
assert.deepStrictEqual(artistsOf({"artist": "A"}), [{"id": "", "name": "A"}]);
assert.deepStrictEqual(artistsOf({}), []);
// filterText: every word must match some name, in any case; an empty text keeps everything
const rows = [
    {"title": "Blue Monday", "artist": "New Order", "album": "Substance"},
    {"name": "Road trip"},
    {"title": "Ceremony", "artists": [{"id": "", "name": "Joy Division"}]}
];
const titles = (text) => C.filterText(rows, text).map(r => r.title ?? r.name);
assert.deepStrictEqual(titles(""), ["Blue Monday", "Road trip", "Ceremony"]);
assert.deepStrictEqual(titles("  "), ["Blue Monday", "Road trip", "Ceremony"]);
assert.deepStrictEqual(titles("blue order"), ["Blue Monday"]);
assert.deepStrictEqual(titles("SUBSTANCE"), ["Blue Monday"]);
assert.deepStrictEqual(titles("trip"), ["Road trip"]);
assert.deepStrictEqual(titles("joy"), ["Ceremony"]);
assert.deepStrictEqual(titles("blue joy"), []);
// trackPositions: every copy of a track, and the same id in another library is another track
assert.deepStrictEqual(C.trackPositions([
    { "library": "a", "id": "1" },
    { "library": "b", "id": "1" },
    { "library": "a", "id": "2" },
    { "library": "a", "id": "1" }
], [{ "library": "a", "id": "1" }]), [0, 3]);

console.log("catalog.test.js: ok");

// browsable: a library loads when it can be listed, not when it first shows up
{
    const caps = ["browse"];
    assert.strictEqual(C.browsable({ "enabled": true, "available": true, "capabilities": [] }), false, "a build still running has no capabilities yet");
    assert.strictEqual(C.browsable({ "enabled": true, "available": true, "capabilities": caps }), true);
    assert.strictEqual(C.browsable({ "enabled": true, "available": false, "capabilities": caps }), false, "unreachable without a sync");
    assert.strictEqual(C.browsable({ "enabled": true, "available": false, "synced": true, "capabilities": caps }), true, "unreachable with a sync");
    assert.strictEqual(C.browsable({ "enabled": false, "available": true, "synced": true, "capabilities": caps }), false);
}

// the sorted-tracks memo: a library rename changes a sort by library only
{
    const opts = { filters: {}, descending: false };
    const a = [{ id: "l1", name: "Old" }];
    const b = [{ id: "l1", name: "New" }];
    assert.notStrictEqual(C.sortSignature(3, opts, "library", "", a), C.sortSignature(3, opts, "library", "", b));
    assert.strictEqual(C.sortSignature(3, opts, "name", "", a), C.sortSignature(3, opts, "name", "", b));
}

// shape: random order holds for a seed, the limit cuts after the order, groups run A to Z and the unnamed last
{
    const tracks = [["Bee", 2001], ["Ant", 1999], ["Cat", 0], ["Ape", 1999], ["dog", 2001]].map(([artist, year], i) => ({ "library": "l", "id": String(i), "title": "t" + i, "artist": artist, "year": year }));
    const ids = list => list.map(t => t.id).join("");
    assert.strictEqual(ids(C.shape(tracks, {}, 1, "")), "01234", "no options leave the order");
    assert.strictEqual(ids(C.shape(tracks, { "limit": 2 }, 1, "")), "01");
    const random = C.shape(tracks, { "sort": "random" }, 7, "");
    assert.strictEqual(ids(random), ids(C.shape(tracks, { "sort": "random" }, 7, "")), "same seed, same order");
    assert.strictEqual(ids(random.slice().sort((a, b) => a.id - b.id)), "01234");
    assert.ok([1, 2, 3, 4, 5, 6].some(s => ids(C.shape(tracks, { "sort": "random" }, s, "")) !== ids(random)), "another seed can differ");
    assert.strictEqual(ids(C.shape(tracks, { "limit": 3 }, 1, "artist")), "102", "limit first, then group A to Z");
    assert.strictEqual(ids(C.shape(tracks, {}, 1, "year")), "13042", "years ascending, no year last, ties keep the order");
    assert.strictEqual(C.groupLabel("initial", { "title": "dog" }), "D");
    assert.strictEqual(C.groupLabel("initial", { "name": "9 Lives" }), "#");
    assert.strictEqual(C.groupLabel("year", { "year": 0 }), "");
}

// the page filter finds Björk with bjork and BJÖRK
{
    const list = [{ "name": "Björk" }, { "name": "Bjarne" }, { "title": "Jóga", "artists": [{ "id": "", "name": "Björk" }] }];
    const found = text => C.filterText(list, text).map(i => i.title ?? i.name);
    assert.deepStrictEqual(found("bjork"), ["Björk", "Jóga"]);
    assert.deepStrictEqual(found("BJÖRK"), ["Björk", "Jóga"]);
    assert.deepStrictEqual(found("joga bjork"), ["Jóga"]);
}

// albums sort Hit 1, Hit 2, Hit 10 and rock next to Rock
{
    const names = ["Hit 10", "rock", "Hit 2", "Soundtrack", "Hit 1", "Rock", "Ärger"];
    const sorted = C.sortBy(names.map(n => ({ "title": n })), i => i.title, i => i.title, false).map(i => i.title);
    assert.deepStrictEqual(sorted, ["Ärger", "Hit 1", "Hit 2", "Hit 10", "Rock", "rock", "Soundtrack"]);
}

// naturalCompare: the hard edges
{
    const cmp = (a, b) => Math.sign(C.naturalCompare(a, b));
    assert.strictEqual(cmp("", ""), 0);
    assert.strictEqual(cmp("", "a"), -1, "empty first");
    assert.strictEqual(cmp("9", "10"), -1, "digits only, as numbers");
    assert.strictEqual(cmp("2", "02"), 1, "leading zeros: equal numbers, then the plain strings");
    assert.strictEqual(cmp("02", "3"), -1);
    assert.strictEqual(cmp("Vol. 99999999999999999999", "Vol. 100000000000000000000"), -1, "runs too long for a number");
    assert.strictEqual(cmp("Track 1b", "Track 1a"), 1);
    assert.strictEqual(cmp("Abc", "abc"), -1, "case only breaks a tie");
}

// fold: accents and case go, the rest stays
{
    assert.strictEqual(C.fold("  Björk  "), "bjork");
    assert.strictEqual(C.fold("CRÈME Brûlée"), "creme brulee");
    assert.strictEqual(C.fold(""), "");
    assert.strictEqual(C.fold(undefined), "");
    assert.strictEqual(C.fold("Straße"), "straße", "lower-casing, not case folding, like the daemon");
}

// a title match from the second library ranks above an album-name match from the first
{
    const libs = ["first", "second"];
    const at = lib => libs.indexOf(lib);
    const t = (library, id, title, album, artist) => C.track({ "library": library, "id": id, "title": title, "album": album, "artist": artist });
    let merged = C.mergeRanked([], [t("first", "1", "Intro", "Summer Hits", "X"), t("first", "2", "Morning", "Summer", "Y")], "tracks", "summer", at);
    merged = C.mergeRanked(merged, [t("second", "3", "Summer", "Other", "Z"), t("second", "4", "Endless Summer", "Other", "Z")], "tracks", "summer", at);
    assert.deepStrictEqual(merged.map(i => i.id), ["3", "4", "2", "1"]);
    // equal ranks keep the library order, then each library's own order
    const a = (library, id, name) => C.album({ "library": library, "id": id, "name": name, "artist": "A" });
    const albums = C.mergeRanked(C.mergeRanked([], [a("second", "s1", "Summer B"), a("second", "s2", "Summer A")], "albums", "summer", at), [a("first", "f1", "Summer C")], "albums", "summer", at);
    assert.deepStrictEqual(albums.map(i => i.rawId), ["f1", "s1", "s2"]);
}

// searchScore: the daemon's tiers
{
    const tr = (title, artist, album, year) => C.track({ "library": "l", "id": "t", "title": title, "artist": artist, "album": album, "year": year });
    const score = (item, q, kind) => C.searchScore(item, kind ?? "tracks", q);
    assert.strictEqual(score(tr("Summer", "", ""), "summer"), 8, "exact title");
    assert.strictEqual(score(tr("Summertime", "", ""), "summer"), 7, "title prefix");
    assert.strictEqual(score(tr("Endless-Summer", "", ""), "summer"), 6, "title word start");
    assert.strictEqual(score(tr("Midsummer", "", ""), "summer"), 5, "title substring");
    assert.strictEqual(score(tr("Intro", "", "Summer"), "summer"), 4, "exact album");
    assert.strictEqual(score(tr("Intro", "Summer Band", ""), "summer"), 3, "artist prefix");
    assert.strictEqual(score(tr("Lose Yourself Tonight", "Daft Robots feat. X", ""), "daft lose"), 0, "words found apart");
    assert.strictEqual(score(tr("Lose", "", ""), "daft lose"), -1, "a word missing");
    assert.strictEqual(score(tr("Hit", "", "", 2003), "2003"), 4, "the year as the whole query");
    assert.strictEqual(score(tr("Hit", "", "", 2003), "hit 2003"), 0, "the year as a word, found apart from the title");
    assert.strictEqual(score(C.album({ "library": "l", "id": "a", "name": "Homogenic", "artist": "Björk" }), "bjork", "albums"), 4);
    assert.strictEqual(score({ "name": "Björk" }, "BJÖRK", "artists"), 8);
}

// Rock, rock and Rock; Pop make two genres, Rock and Pop, with Rock's spelling
{
    const albums = [["a1", "rock"], ["a2", "Rock"], ["a3", "Rock; Pop"], ["a4", ""]].map(([id, genre]) => C.album({ "library": "l", "id": id, "name": id, "genre": genre, "trackCount": 2 }));
    const genres = C.genreList(albums, [], () => true);
    assert.deepStrictEqual(genres.map(g => [g.id, g.name, g.albumCount, g.trackCount]).sort(), [["pop", "Pop", 1, 2], ["rock", "Rock", 3, 6]]);
    assert.deepStrictEqual(albums[2].genres, [{ "id": "rock", "name": "Rock" }, { "id": "pop", "name": "Pop" }]);
    assert.strictEqual(albums[2].genres[0].id, "rock");
    assert.deepStrictEqual(C.genreKeys(" Rock ;; róck; Pop ;"), ["rock", "pop"]);
    // a track off its album's genres counts for its own; one inside them doesn't count twice
    const tracks = [["t1", "a3", "Pop"], ["t2", "a1", "Jazz"]].map(([id, albumId, genre]) => C.track({ "library": "l", "id": id, "albumId": albumId, "genre": genre }));
    const withTracks = C.genreList(albums, tracks, () => true);
    assert.deepStrictEqual(withTracks.map(g => [g.id, g.albumCount, g.trackCount]).sort(), [["jazz", 0, 1], ["pop", 1, 2], ["rock", 3, 6]]);
    assert.deepStrictEqual(C.genreList(albums, tracks, lib => lib !== "l"), [], "disabled libraries count for nothing");
}

// a queue started from an ad hoc list keeps its name
assert.deepStrictEqual(C.contextOf({ "kind": "adhoc", "name": "Picked" }), { "type": "adhoc", "name": "Picked" });
