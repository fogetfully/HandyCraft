package usecase

import (
	"encoding/json"
	"errors"
	"reflect"
	"testing"

	"backend/internal/model"
)

func TestCheckPostEditor(t *testing.T) {
	const authorID = 1
	for _, tc := range []struct {
		name   string
		userID int64
		role   string
		status string
		want   error
	}{
		{"author", 1, "user", "active", nil},
		{"own draft", 1, "user", "draft", nil},
		{"admin", 2, "admin", "archived", nil},
		{"admin draft", 2, "admin", "draft", nil},
		{"other user", 2, "user", "active", ErrPostForbidden},
		{"other archive", 2, "user", "archived", ErrPostForbidden},
		{"hidden draft", 2, "user", "draft", ErrPostNotFound},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := checkPostEditor(tc.userID, tc.role, authorID, tc.status)
			if !errors.Is(got, tc.want) {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
		})
	}
}

func TestUpdatePostBeforeStorage(t *testing.T) {
	// У Usecase здесь нет БД. Проверки должны завершиться до начала транзакции.
	uc := &Usecase{}
	for _, tc := range []struct {
		postID int64
		userID int64
		role   string
		want   error
	}{
		{1, 0, "admin", ErrPostUnauthorized},
		{1, -1, "user", ErrPostUnauthorized},
		{1, 1, "", ErrPostUnauthorized},
		{1, 1, "unknown", ErrPostUnauthorized},
		{0, 1, "user", ErrPostNotFound},
		{1 << 31, 1, "admin", ErrPostNotFound},
	} {
		_, err := uc.UpdatePost(t.Context(), tc.postID, tc.userID, tc.role, model.UpdatePost{})
		if !errors.Is(err, tc.want) {
			t.Errorf("post %d, user %d, role %q: got %v, want %v", tc.postID, tc.userID, tc.role, err, tc.want)
		}
	}
}

// Проверяем все девять сочетаний исходного и целевого статусов.
func TestPostStatusChanges(t *testing.T) {
	for _, tc := range []struct {
		from, to string
		allowed  bool
	}{
		{"draft", "draft", true},
		{"draft", "active", true},
		{"draft", "archived", false},
		{"active", "draft", false},
		{"active", "active", true},
		{"active", "archived", true},
		{"archived", "draft", false},
		{"archived", "active", true},
		{"archived", "archived", true},
	} {
		t.Run(tc.from+" to "+tc.to, func(t *testing.T) {
			err := validatePostStatusChange(tc.from, tc.to)
			if (err == nil) != tc.allowed {
				t.Fatalf("allowed = %v, error = %v", tc.allowed, err)
			}
		})
	}
}

// Разбираем JSON как в настоящем запросе, чтобы проверить разницу между
// отсутствующим полем, явным null и числом 0.
func TestPreparePostUpdate(t *testing.T) {
	zero, five := 0, 5
	draft := model.NewPost{Type: "product", Title: "Плед", Status: "draft"}
	stockedDraft := draft
	stockedDraft.Quantity = &five
	active := model.NewPost{Type: "product", Title: "Плед", Status: "active", Quantity: &five}
	soldOut := active
	soldOut.Quantity = &zero
	archived := soldOut
	archived.Status = "archived"
	idea := model.NewPost{Type: "idea", Title: "Узор", Status: "active"}
	order := model.NewPost{Type: "order", Title: "Шарф", Status: "archived"}

	for _, tc := range []struct {
		name    string
		current model.NewPost
		body    string
		want    model.NewPost
		field   string
	}{
		{"keep draft", draft, `{}`, draft, ""},
		{"saved stock", stockedDraft, `{"status":"active"}`, active, ""},
		{"new stock", draft, `{"status":"active","quantity":5}`, active, ""},
		{"explicit zero", draft, `{"status":"active","quantity":0}`, soldOut, ""},
		{"missing stock", draft, `{"status":"active"}`, model.NewPost{}, "quantity"},
		{"missing title", model.NewPost{Type: "idea", Status: "draft"}, `{"status":"active"}`, model.NewPost{}, "title"},
		{"new title", model.NewPost{Type: "idea", Status: "draft"}, `{"status":"active","title":" Узор "}`, idea, ""},
		{"archive", active, `{"status":"archived"}`, archived, ""},
		{"archive overrides stock", active, `{"status":"archived","quantity":8}`, archived, ""},
		{"negative stock", active, `{"status":"archived","quantity":-1}`, model.NewPost{}, "quantity"},
		{"restore without stock", archived, `{"status":"active"}`, model.NewPost{}, "quantity"},
		{"restore null stock", archived, `{"status":"active","quantity":null}`, model.NewPost{}, "quantity"},
		{"restore zero stock", archived, `{"status":"active","quantity":0}`, soldOut, ""},
		{"restore stock", archived, `{"status":"active","quantity":5}`, active, ""},
		{"restore order", order, `{"status":"active"}`, model.NewPost{Type: "order", Title: "Шарф", Status: "active"}, ""},
		{"back to draft", active, `{"status":"draft"}`, model.NewPost{}, "status"},
		{"unknown status", active, `{"status":"sold"}`, model.NewPost{}, "status"},
		{"null status", active, `{"status":null}`, model.NewPost{}, "status"},
		{"blank title", draft, `{"title":"  "}`, model.NewPost{}, "title"},
		{"null images", idea, `{"imageIds":null}`, model.NewPost{}, "imageIds"},
		{"duplicate images", idea, `{"imageIds":[1,1]}`, model.NewPost{}, "imageIds"},
		{"idea price", idea, `{"price":null}`, model.NewPost{}, "price"},
		{"idea stock", idea, `{"quantity":0}`, model.NewPost{}, "quantity"},
		{"product deadline", active, `{"desiredDeadline":null}`, model.NewPost{}, "desiredDeadline"},
		{"product payment", active, `{"desiredPayment":10}`, model.NewPost{}, "desiredPayment"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var patch model.UpdatePost
			if err := json.Unmarshal([]byte(tc.body), &patch); err != nil {
				t.Fatal(err)
			}
			got, err := preparePostUpdate(tc.current, patch)
			if tc.field != "" {
				var field *PostFieldError
				if !errors.As(err, &field) || field.Field != tc.field {
					t.Fatalf("want error on %s, got %v", tc.field, err)
				}
				return
			}
			// DeepEqual сравнивает значения за указателями, включая остаток товара.
			if err != nil || !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("got %+v, want %+v, error = %v", got, tc.want, err)
			}
		})
	}
	if five != 5 || zero != 0 {
		t.Fatal("update changed the original stock")
	}
}

func TestPreparePostUpdateClearsFields(t *testing.T) {
	description := "Тёплый плед"
	price := 1200.0
	original := model.NewPost{
		Type: "product", Status: "draft", Title: "Плед",
		Description: &description, Price: &price, ImageIDs: []int64{3, 5},
	}
	var patch model.UpdatePost
	if err := json.Unmarshal([]byte(`{"description":null,"price":null,"imageIds":[]}`), &patch); err != nil {
		t.Fatal(err)
	}
	got, err := preparePostUpdate(original, patch)
	if err != nil || got.Description != nil || got.Price != nil || got.ImageIDs == nil || len(got.ImageIDs) != 0 {
		t.Fatalf("expected fields to be cleared: %+v, %v", got, err)
	}
	if got.Title != original.Title || got.Status != original.Status {
		t.Fatal("update changed omitted fields")
	}
}
