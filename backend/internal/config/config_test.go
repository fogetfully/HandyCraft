package config

import "testing"

func TestMustUsesHTTPAddr(t *testing.T) {
	t.Setenv("HTTP_ADDR", ":8080")

	cfg := Must()
	if cfg.Addr != ":8080" {
		t.Fatalf("Addr = %q, want %q", cfg.Addr, ":8080")
	}
}

func TestMustDefaultsHTTPAddr(t *testing.T) {
	t.Setenv("HTTP_ADDR", "")

	cfg := Must()
	if cfg.Addr != "0.0.0.0:8000" {
		t.Fatalf("Addr = %q, want %q", cfg.Addr, "0.0.0.0:8000")
	}
}
