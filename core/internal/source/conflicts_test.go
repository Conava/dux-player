package source

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestServerKey(t *testing.T) {
	tests := []struct {
		name, addr, want string
	}{
		{"default http port and trailing slash", "http://Host:80/", "host"},
		{"https without port", "https://host", "host"},
		{"bare host with slash", "host/", "host"},
		{"bare host with the https port", "HOST:443", "host"},
		{"other port kept", "http://host:4533", "host:4533"},
		{"bare host with other port", "host:4533", "host:4533"},
		{"path kept, its case too", "https://host/Navidrome//", "host/Navidrome"},
		{"ipv6 with default port", "https://[::1]:443/", "[::1]"},
		{"ipv6 with port", "[::1]:4533", "[::1]:4533"},
		{"surrounding space", "  host:4533 ", "host:4533"},
		{"empty", "", ""},
		{"no host", "http://", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, ServerKey(tt.addr))
		})
	}
}

func TestInFolder(t *testing.T) {
	tests := []struct {
		name, path, root string
		want             bool
	}{
		{"same", "/music", "/music", true},
		{"below", "/music/rock", "/music", true},
		{"parent", "/music", "/music/rock", false},
		{"shared prefix only", "/music2", "/music", false},
		{"unrelated", "/films", "/music", false},
		{"root folder holds everything", "/music", "/", true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, InFolder(tt.path, tt.root))
		})
	}
}
