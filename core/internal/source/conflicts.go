package source

import (
	"net"
	"net/url"
	"path/filepath"
	"strings"
)

// ServerKey is a server address without what doesn't tell two servers apart:
// the scheme, a default port (80, 443), the case of the host and trailing
// slashes. It is "" for an address with no host. An address may come without
// a scheme, the way servers print it ("192.168.1.10:4533").
func ServerKey(addr string) string {
	addr = strings.TrimSpace(addr)
	if !strings.Contains(addr, "://") {
		addr = "//" + addr
	}
	u, err := url.Parse(addr)
	if err != nil || u.Hostname() == "" {
		return ""
	}
	host := strings.ToLower(u.Hostname())
	switch port := u.Port(); {
	case port != "" && port != "80" && port != "443":
		host = net.JoinHostPort(host, port)
	case strings.Contains(host, ":"):
		host = "[" + host + "]"
	}
	return host + strings.TrimRight(u.Path, "/")
}

// InFolder says whether path is root or inside it; both are clean absolute
// paths.
func InFolder(path, root string) bool {
	rel, err := filepath.Rel(root, path)
	return err == nil && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

// ConfigFolders is a library config's "folders" list: its absolute folders,
// cleaned.
func ConfigFolders(config map[string]any) []string {
	raw, _ := config["folders"].([]any)
	var out []string
	for _, v := range raw {
		if s, ok := v.(string); ok && filepath.IsAbs(s) {
			out = append(out, filepath.Clean(s))
		}
	}
	return out
}
