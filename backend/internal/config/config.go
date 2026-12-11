// Конфигурация сервера

package config

import "os"

type Config struct {
	Addr        string
	DatabaseURL string
}

func Must() Config {
	addr := os.Getenv("HTTP_ADDR")
	if addr == "" {
		addr = "0.0.0.0:8000"
	}

	databaseURL := os.Getenv("DATABASE_URL")

	return Config{
		Addr:        addr,
		DatabaseURL: databaseURL,
	}
}
