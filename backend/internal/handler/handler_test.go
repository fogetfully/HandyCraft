package handler

import (
	"backend/internal/config"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestListPublicationsReturnsDemoFeed(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	RegisterRoutes(router, nil, &config.Config{})

	response := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/api/v1/posts", nil)
	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, response.Code)
	}

	func TestListPublicationsFiltersByTypeAndAuthorCity(t *testing.T) {
		gin.SetMode(gin.TestMode)
		router := gin.New()
		RegisterRoutes(router, nil, &config.Config{})

		query := url.Values{}
		query.Set("type", "idea")
		query.Set("city", "Казань")
		response := httptest.NewRecorder()
		request := httptest.NewRequest(
			http.MethodGet,
			"/api/v1/posts?"+query.Encode(),
			nil,
		)
		router.ServeHTTP(response, request)

		if response.Code != http.StatusOK {
			t.Fatalf("expected status %d, got %d", http.StatusOK, response.Code)
		}

		var page struct {
			Items []struct {
				ID     int    `json:"id"`
				Type   string `json:"type"`
				Author struct {
					City string `json:"city"`
				} `json:"author"`
			} `json:"items"`
		}
		if err := json.Unmarshal(response.Body.Bytes(), &page); err != nil {
			t.Fatalf("decode filtered feed response: %v", err)
		}
		if len(page.Items) != 2 {
			t.Fatalf("expected 2 matching posts, got %d", len(page.Items))
		}
		for _, post := range page.Items {
			if post.Type != "idea" || post.Author.City != "Казань" {
				t.Fatalf("post does not match filters: %+v", post)
			}
		}
	}

	var page struct {
		Items []struct {
			ID     int    `json:"id"`
			Type   string `json:"type"`
			Title  string `json:"title"`
			Images []struct {
				URL string `json:"url"`
			} `json:"images"`
		} `json:"items"`
		NextCursor *string `json:"nextCursor"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &page); err != nil {
		t.Fatalf("decode feed response: %v", err)
	}
	if len(page.Items) != 14 {
		t.Fatalf("expected 14 demo posts, got %d", len(page.Items))
	}
	if page.Items[0].Type != "idea" || page.Items[0].Title == "" || len(page.Items[0].Images) == 0 {
		t.Fatalf("first demo post is missing its expected content: %+v", page.Items[0])
	}
	if page.NextCursor != nil {
		t.Fatalf("expected no next cursor, got %q", *page.NextCursor)
	}
}
