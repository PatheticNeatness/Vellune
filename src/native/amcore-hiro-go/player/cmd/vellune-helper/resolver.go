package main

import (
	"context"
	"encoding/binary"
	"net"
	"os"
	"strings"
	"time"
)

func init() {
	candidates := parseDNSCandidates()
	if len(candidates) == 0 {
		// Windows and other desktop systems already have a working system
		// resolver. Do not replace it with public DNS when no explicit server
		// was supplied (TAKT always supplies its Android link DNS, Vellune not).
		return
	}
	chosen := candidates[0]
	for _, server := range candidates {
		if dnsServerResponds(server) {
			chosen = server
			break
		}
	}
	dialer := &net.Dialer{Timeout: 5 * time.Second}
	net.DefaultResolver = &net.Resolver{
		PreferGo: true,
		Dial: func(ctx context.Context, network, _ string) (net.Conn, error) {
			if network != "tcp" {
				network = "udp"
			}
			return dialer.DialContext(ctx, network, chosen)
		},
	}
}

func parseDNSCandidates() []string {
	var out []string
	add := func(raw string) {
		raw = strings.TrimSpace(raw)
		if raw == "" {
			return
		}
		if host, port, err := net.SplitHostPort(raw); err == nil {
			raw = net.JoinHostPort(strings.Trim(host, "[]"), port)
		} else if strings.Contains(raw, ":") && !strings.HasPrefix(raw, "[") {
			// Bare IPv6 address.
			raw = net.JoinHostPort(raw, "53")
		} else {
			raw = net.JoinHostPort(raw, "53")
		}
		out = append(out, raw)
	}
	if v := os.Getenv("VELLUNE_DNS"); v != "" {
		for _, p := range strings.Split(v, ",") {
			add(p)
		}
	}
	if data, err := os.ReadFile("/etc/resolv.conf"); err == nil {
		for _, line := range strings.Split(string(data), "\n") {
			fields := strings.Fields(line)
			if len(fields) >= 2 && fields[0] == "nameserver" {
				add(fields[1])
			}
		}
	}
	return out
}

func dnsServerResponds(server string) bool {
	query := buildDNSQuery("init.itunes.apple.com")
	conn, err := net.DialTimeout("udp", server, 2*time.Second)
	if err != nil {
		return false
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(2 * time.Second))
	if _, err := conn.Write(query); err != nil {
		return false
	}
	buf := make([]byte, 512)
	n, err := conn.Read(buf)
	return err == nil && n >= 12 && buf[0] == query[0] && buf[1] == query[1] && buf[3]&0x0f == 0
}

func buildDNSQuery(name string) []byte {
	var b []byte
	b = append(b, 0x53, 0x4f, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00)
	for _, label := range strings.Split(name, ".") {
		b = append(b, byte(len(label)))
		b = append(b, label...)
	}
	b = append(b, 0)
	b = binary.BigEndian.AppendUint16(b, 1)
	b = binary.BigEndian.AppendUint16(b, 1)
	return b
}
