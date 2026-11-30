# Sorting a track list below the compact width: the split button picks the key and flips the direction, and the rows
# show the sorted value on their title line, off the subtitle. Fails when the order or the value doesn't follow.
failed=0
fact() { echo "$1" >>"$W/out/facts.txt"; }
fail() {
    echo "FAIL $1" | tee -a "$W/out/facts.txt"
    failed=1
}
expect() {
    if [ "$2" = "$3" ]; then fact "ok   $1: $2"; else fail "$1: wanted '$3', got '$2'"; fi
}
silence() { ffmpeg -loglevel error -f lavfi -i anullsrc=r=44100:cl=mono -t 1 -metadata title="$1" -metadata artist="$2" -metadata album="Odds" -metadata track=1 "$3"; }
# the rows' field, comma separated, in list order
rows() { ask props TrackRow "$1" | python3 -I -c 'import json, sys; print(",".join(str(v["title"] if isinstance(v, dict) else v) for v in json.load(sys.stdin)))'; }
resize() {
    hyprctl dispatch "hl.dsp.window.resize({x=$1,y=$2})" >/dev/null
    settle 2
}

mkdir -p "$W/music/Aaa Artist" "$W/music/Zzz Artist"
silence "Odd A" "Aaa Artist" "$W/music/Aaa Artist/a.flac"
silence "Odd Z" "Zzz Artist" "$W/music/Zzz Artist/z.flac"
library=$(dp ipc libraries.list | python3 -I -c 'import json, sys; d = json.load(sys.stdin); print(d.get("result", d)[0]["id"] if isinstance(d, dict) else d[0]["id"])')
rpc libraries.scan "{\"library\":\"$library\"}" >/dev/null
settle 5

hyprctl dispatch 'hl.dsp.window.float({action="set"})' >/dev/null
resize 1600 1000
go tracks
settle 1
expect "wide: no sort button" "$(ask namedAll "Sort by" | tr -d '\n')" ""
shot narrowsort-wide
resize 700 900
settle 1
shot narrowsort-title
expect "title sort: no value on the rows" "$(ask props TrackRow sortText | tr -d '[]",')" ""

clicknamed "Sort by"
settle 1
shot narrowsort-menu
key() { wtype "$@"; settle 0.6; }
key -k Down
key -k Return
settle 1
shot narrowsort-artist
expect "artist sort: rows show the artist" "$(rows sortText)" "Aaa Artist,Test Artist,Test Artist,Test Artist,Test Artist,Test Artist,Test Artist,Test Artist,Test Artist,Zzz Artist"
expect "artist sort: first row" "$(rows track | cut -d, -f1)" "Odd A"
expect "artist sort: the subtitle drops the artist" "$(ask props TrackRow info | tr -d '[]"' | cut -d, -f1)" "Odds"
clicknamed "Sort by: Artist"
settle 1
shot narrowsort-desc
expect "flipped: first row" "$(rows track | cut -d, -f1)" "Odd Z"
expect "flipped: last row" "$(rows track | rev | cut -d, -f1 | rev)" "Odd A"
ui pref language '"ar"'
settle 2
shot narrowsort-rtl
x=$(ask props TrackSortButton x | tr -d '[]' | cut -d, -f1 | cut -d. -f1)
[ "${x:-0}" -gt 100 ] && side=right || side="left ($x)"
expect "rtl: the button stays at the right end, opposite Shuffle all" "$side" right
ui pref language '""'
exit "$failed"
