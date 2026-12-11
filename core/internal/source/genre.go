package source

import (
	"slices"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"
)

// Fold makes text compare without case and accents: NFKD without the
// combining marks, then lower case.
func Fold(text string) string {
	var b strings.Builder
	for _, r := range norm.NFKD.String(strings.TrimSpace(text)) {
		if !unicode.Is(unicode.Mn, r) {
			b.WriteRune(unicode.ToLower(r))
		}
	}
	return b.String()
}

// GenreKeys are the folded genres of a genre field: a local file's genres
// are joined with "; ". "/" is no separator (R&B/Soul).
func GenreKeys(genre string) []string {
	var out []string
	for _, g := range strings.Split(genre, ";") {
		if k := Fold(g); k != "" && !slices.Contains(out, k) {
			out = append(out, k)
		}
	}
	return out
}

// Genres splits a genre field like GenreKeys, keeping the first spelling of
// each genre.
func Genres(field string) []string {
	var out, keys []string
	for _, g := range strings.Split(field, ";") {
		if k := Fold(g); k != "" && !slices.Contains(keys, k) {
			keys = append(keys, k)
			out = append(out, strings.TrimSpace(g))
		}
	}
	return out
}

// HasGenre says whether one of a genre field's genres is genre, folded.
func HasGenre(field, genre string) bool {
	k := Fold(genre)
	return k != "" && slices.Contains(GenreKeys(field), k)
}
