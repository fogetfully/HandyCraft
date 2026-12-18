package usecase

import (
	"errors"
	"strings"
	"testing"

	"backend/internal/model"
)

// TestValidatePost передаёт в validatePost разные варианты публикаций.
// Пустое поле field в таблице означает, что ожидаем успешную проверку.
func TestValidatePost(t *testing.T) {
	zero, negative := 0, -1
	badDate := "2026-02-30"
	for _, tc := range []struct {
		name  string
		input model.NewPost
		field string
	}{
		{"draft", model.NewPost{Type: "product", Status: "draft"}, ""},
		{"empty stock", model.NewPost{Type: "product", Status: "active", Title: "Плед", Quantity: &zero}, ""},
		{"missing stock", model.NewPost{Type: "product", Status: "active", Title: "Плед"}, "quantity"},
		{"negative stock", model.NewPost{Type: "product", Status: "draft", Quantity: &negative}, "quantity"},
		{"missing title", model.NewPost{Type: "idea", Status: "active"}, "title"},
		{"unicode title", model.NewPost{Type: "idea", Status: "active", Title: strings.Repeat("я", 100)}, ""},
		{"long title", model.NewPost{Type: "idea", Status: "active", Title: strings.Repeat("я", 101)}, "title"},
		{"archive", model.NewPost{Type: "order", Status: "archived"}, "status"},
		{"wrong type", model.NewPost{Type: "idea", Status: "draft", Quantity: &zero}, "quantity"},
		{"invalid date", model.NewPost{Type: "order", Status: "draft", DesiredDeadline: &badDate}, "desiredDeadline"},
		{"duplicate images", model.NewPost{Type: "idea", Status: "draft", ImageIDs: []int64{3, 3}}, "imageIds"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := validatePost(tc.input)
			if tc.field == "" && err == nil {
				return
			}
			var field *PostFieldError
			if !errors.As(err, &field) || field.Field != tc.field {
				t.Fatalf("expected error field %q, got %v", tc.field, err)
			}
		})
	}
}
