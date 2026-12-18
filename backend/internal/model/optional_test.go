package model

import (
	"encoding/json"
	"slices"
	"testing"
)

func TestUpdatePostDescription(t *testing.T) {
	for _, tc := range []struct {
		name    string
		body    string
		present bool
		hasText bool
		text    string
	}{
		{"omitted", `{}`, false, false, ""},
		{"null", `{"description":null}`, true, false, ""},
		{"empty string", `{"description":""}`, true, true, ""},
		{"new text", `{"description":"Мягкий плед"}`, true, true, "Мягкий плед"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var input UpdatePost
			if err := json.Unmarshal([]byte(tc.body), &input); err != nil {
				t.Fatal(err)
			}
			got := input.Description
			if got.Present != tc.present || (got.Value != nil) != tc.hasText {
				t.Fatalf("unexpected description state: %+v", got)
			}
			if got.Value != nil && *got.Value != tc.text {
				t.Fatalf("description = %q, want %q", *got.Value, tc.text)
			}
		})
	}
}

func TestUpdatePostZeroAndEmptyList(t *testing.T) {
	// Клиент обнулил остаток и убрал изображения, но не менял цену.
	var input UpdatePost
	if err := json.Unmarshal([]byte(`{"quantity":0,"imageIds":[]}`), &input); err != nil {
		t.Fatal(err)
	}
	if q := input.Quantity; !q.Present || q.Value == nil || *q.Value != 0 {
		t.Fatalf("expected explicit zero: %+v", q)
	}
	if ids := input.ImageIDs; !ids.Present || ids.Value == nil || len(*ids.Value) != 0 {
		t.Fatalf("expected empty image list: %+v", ids)
	}
	if input.Price.Present {
		t.Fatal("omitted price marked as present")
	}
}

func TestUpdatePostImageOrderAndPrice(t *testing.T) {
	var input UpdatePost
	if err := json.Unmarshal([]byte(`{"imageIds":[3,1,4],"price":12.5}`), &input); err != nil {
		t.Fatal(err)
	}
	if ids := input.ImageIDs; !ids.Present || ids.Value == nil || !slices.Equal(*ids.Value, []int64{3, 1, 4}) {
		t.Fatalf("unexpected image list: %+v", ids)
	}
	if p := input.Price; !p.Present || p.Value == nil || *p.Value != 12.5 {
		t.Fatalf("unexpected price: %+v", p)
	}
}

func TestUpdatePostWrongType(t *testing.T) {
	var input UpdatePost
	if err := json.Unmarshal([]byte(`{"quantity":"пять"}`), &input); err == nil {
		t.Fatal("expected an error for a string instead of an integer")
	}
}
