package usecase

import (
	"errors"
	"strings"
	"testing"

	"backend/internal/model"
)

// TestValidatePublication передаёт в validatePublication разные варианты публикаций.
// Пустое поле field в таблице означает, что ожидаем успешную проверку.
func TestValidatePublication(t *testing.T) {
	zero, negative := 0, -1
	badDate := "2026-02-30"
	for _, tc := range []struct {
		name  string
		input model.NewPublication
		field string
	}{
		{"draft", model.NewPublication{Type: "product", Status: "draft"}, ""},
		{"empty stock", model.NewPublication{Type: "product", Status: "active", Title: "Плед", Quantity: &zero}, ""},
		{"missing stock", model.NewPublication{Type: "product", Status: "active", Title: "Плед"}, "quantity"},
		{"negative stock", model.NewPublication{Type: "product", Status: "draft", Quantity: &negative}, "quantity"},
		{"missing title", model.NewPublication{Type: "idea", Status: "active"}, "title"},
		{"unicode title", model.NewPublication{Type: "idea", Status: "active", Title: strings.Repeat("я", 100)}, ""},
		{"long title", model.NewPublication{Type: "idea", Status: "active", Title: strings.Repeat("я", 101)}, "title"},
		{"archive", model.NewPublication{Type: "order", Status: "archived"}, "status"},
		{"wrong type", model.NewPublication{Type: "idea", Status: "draft", Quantity: &zero}, "quantity"},
		{"invalid date", model.NewPublication{Type: "order", Status: "draft", DesiredDeadline: &badDate}, "desiredDeadline"},
		{"duplicate images", model.NewPublication{Type: "idea", Status: "draft", ImageIDs: []int64{3, 3}}, "imageIds"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := validatePublication(tc.input)
			if tc.field == "" && err == nil {
				return
			}
			var field *PublicationFieldError
			if !errors.As(err, &field) || field.Field != tc.field {
				t.Fatalf("expected error field %q, got %v", tc.field, err)
			}
		})
	}
}
