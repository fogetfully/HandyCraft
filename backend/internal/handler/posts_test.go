package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"backend/internal/config"
	"backend/internal/usecase"

	"github.com/gin-gonic/gin"
)

// Роут PATCH пока выключен. Проверяем преобразование ошибок отдельно от роутера.
func TestWritePostAccessError(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for _, tc := range []struct {
		err    error
		status int
	}{
		{usecase.ErrPostUnauthorized, http.StatusUnauthorized},
		{usecase.ErrPostForbidden, http.StatusForbidden},
		{usecase.ErrPostNotFound, http.StatusNotFound},
	} {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		writePostError(c, fmt.Errorf("update: %w", tc.err))
		var problem Problem
		if err := json.Unmarshal(w.Body.Bytes(), &problem); err != nil {
			t.Fatal(err)
		}
		if w.Code != tc.status || problem.Status != tc.status || w.Header().Get("Content-Type") != "application/problem+json" {
			t.Errorf("error %v: got %d %s", tc.err, w.Code, w.Body)
		}
	}
}

// TestUserPostsInvalidParameters проверяет HTTP-статус и имя ошибочного поля
// для некорректных запросов к списку публикаций пользователя.
func TestUserPostsInvalidParameters(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	// База здесь не нужна. Некорректный запрос должен быть отклонён до обращения к ней.
	RegisterRoutes(router, usecase.New(nil, config.Config{}), &config.Config{})
	for _, tc := range []struct {
		path   string
		status int
		field  string
	}{
		{"/users/0/posts", 400, ""},
		{"/users/abc/posts", 400, ""},
		{"/users/2/posts?limit=x", 400, ""},
		{"/users/2/posts?limit=0", 422, "limit"},
		{"/users/2/posts?limit=101", 422, "limit"},
		{"/users/2/posts?status=unknown", 422, "status"},
		{"/users/2/posts?type=unknown", 422, "type"},
		{"/users/2/posts?cursor=abc", 422, "cursor"},
	} {
		t.Run(tc.path, func(t *testing.T) {
			response := httptest.NewRecorder()
			router.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1"+tc.path, nil))
			var problem Problem
			if err := json.Unmarshal(response.Body.Bytes(), &problem); err != nil {
				t.Fatal(err)
			}
			if response.Code != tc.status || problem.Status != tc.status || response.Header().Get("Content-Type") != "application/problem+json" {
				t.Fatalf("unexpected response: %d %s", response.Code, response.Body)
			}
			if tc.field != "" && (len(problem.Errors) != 1 || problem.Errors[0].Field != tc.field) {
				t.Fatalf("expected error on %s, got %+v", tc.field, problem)
			}
		})
	}
}

// TestDemoPostHandlersStillWorkWithoutDatabase проверяет, что демо и заглушки
// продолжают отвечать без подключения к PostgreSQL.
func TestDemoPostHandlersStillWorkWithoutDatabase(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	RegisterRoutes(router, nil, &config.Config{})
	for _, tc := range []struct {
		method, path, body string
		status             int
		want               string
	}{
		{"GET", "/posts/1", "", 200, "Подставка под книгу из дуба"},
		{"GET", "/posts/2", "", 404, "Публикация не найдена"},
		{"POST", "/posts", `{"type":"idea","title":"Тест"}`, 201, `"id":2`},
		{"PATCH", "/posts/1", "{}", 501, "Метод ещё не реализован"},
		{"DELETE", "/posts/1", "", 501, "Метод ещё не реализован"},
		{"PUT", "/posts/1/like", "", 501, "Метод ещё не реализован"},
		{"PUT", "/posts/1/bookmark", "", 501, "Метод ещё не реализован"},
	} {
		request := httptest.NewRequest(tc.method, "/api/v1"+tc.path, strings.NewReader(tc.body))
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		if response.Code != tc.status || !strings.Contains(response.Body.String(), tc.want) {
			t.Errorf("%s %s: %d %s", tc.method, tc.path, response.Code, response.Body)
		}
	}
}
