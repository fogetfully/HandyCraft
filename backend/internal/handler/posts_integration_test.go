package handler

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"testing"

	"backend/internal/config"
	"backend/internal/model"
	"backend/internal/storage"
	"backend/internal/usecase"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
	_ "github.com/lib/pq"
)

// Для этой проверки нужна отдельная PostgreSQL с применёнными миграциями.
// Временные таблицы видны только одному соединению и исчезнут при его закрытии.
func newPostsTestDB(t *testing.T) *sqlx.DB {
	t.Helper()
	url := os.Getenv("POSTS_TEST_DATABASE_URL")
	if url == "" {
		t.Skip("задайте POSTS_TEST_DATABASE_URL для интеграционного теста")
	}
	db, err := sqlx.Connect("postgres", url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	db.SetMaxOpenConns(1)
	_, err = db.Exec(`
		CREATE TEMP TABLE "Users" (LIKE public."Users" INCLUDING DEFAULTS);
		CREATE TEMP TABLE "Posts" (LIKE public."Posts" INCLUDING DEFAULTS);
		CREATE TEMP TABLE "Images" (LIKE public."Images" INCLUDING DEFAULTS);
		CREATE TEMP TABLE "Orders" (LIKE public."Orders" INCLUDING DEFAULTS);
		CREATE TEMP TABLE "Products" (LIKE public."Products" INCLUDING DEFAULTS);
		CREATE TEMP SEQUENCE test_post_id START 100;
		ALTER TABLE pg_temp."Posts" ALTER COLUMN "PostID" SET DEFAULT nextval('test_post_id');

		INSERT INTO pg_temp."Users" ("UserID","Name","email","password","created","city","AvatarID")
		VALUES (1,'Иван','one@example.test','test',now(),'Москва',1),
		       (2,'Анна','two@example.test','test',now(),'Омск',NULL);
		INSERT INTO pg_temp."Images" ("ImageID","UploaderID","StorageKey","created")
		VALUES (1,1,'https://example.test/avatar',now()), (2,1,'https://example.test/a',now()),
		       (3,1,'https://example.test/b',now()), (4,2,'https://example.test/other',now());
		INSERT INTO pg_temp."Posts" ("PostID","AuthorID","Title","Type","Status","created","deleted")
		VALUES (1,1,'Идея','idea','active','2026-01-01',NULL),
		       (2,1,'Архив','order','archived','2026-01-01',NULL),
		       (3,1,'Черновик','idea','draft','2026-01-02',NULL),
		       (4,1,'Удалено','idea','active','2026-01-03',now());
		INSERT INTO pg_temp."Orders" ("PostID","DesiredDeadline","DesiredPayment")
		VALUES (2,'2026-12-30',100.50);
	`)
	if err != nil {
		t.Fatal(err)
	}

	return db
}

func TestPostsPostgreSQL(t *testing.T) {
	db := newPostsTestDB(t)
	gin.SetMode(gin.TestMode)
	router := gin.New()
	cfg := config.Config{}
	uc := usecase.New(storage.New(db, cfg), cfg)
	RegisterRoutes(router, uc, &cfg)
	get := func(path string, status int) model.PostPage {
		t.Helper()
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/users/"+path, nil))
		if w.Code != status {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body)
		}
		var page model.PostPage
		if status == http.StatusOK {
			if err := json.Unmarshal(w.Body.Bytes(), &page); err != nil || page.Items == nil {
				t.Fatalf("invalid page: %s", w.Body)
			}
		}
		return page
	}

	// Одинаковое время создания у записей 1 и 2 проверяет сортировку по второму ключу.
	first := get("1/posts?limit=1", 200)
	if len(first.Items) != 1 || first.Items[0].ID != 2 || first.NextCursor == nil {
		t.Fatalf("first page: %+v", first)
	}
	order := first.Items[0]
	if order.DesiredDeadline == nil || *order.DesiredDeadline != "2026-12-30" ||
		order.DesiredPayment == nil || *order.DesiredPayment != 100.5 || order.Author.Avatar == nil {
		t.Fatalf("order: %+v", order)
	}
	second := get("1/posts?limit=1&cursor="+*first.NextCursor, 200)
	if len(second.Items) != 1 || second.Items[0].ID != 1 || second.NextCursor != nil || second.Items[0].Images == nil {
		t.Fatalf("second page: %+v", second)
	}
	if len(get("1/posts?type=order&status=archived", 200).Items) != 1 ||
		len(get("1/posts?status=draft", 200).Items) != 0 || len(get("2/posts", 200).Items) != 0 {
		t.Fatal("wrong visibility or filters")
	}
	get("999/posts", 404)

	// Моки HTTP пока включены. Будущую ленту, чтение и запись тестируем через usecase.
	ctx := t.Context()
	feed, err := uc.ListPosts(ctx, 0, usecase.PostQuery{Limit: 20, City: "Москва"})
	if err != nil || len(feed.Items) != 1 || feed.Items[0].ID != 1 {
		t.Fatalf("feed: %+v, %v", feed, err)
	}
	for _, id := range []int64{3, 4, 999} {
		if _, err := uc.PostByID(ctx, id); !errors.Is(err, usecase.ErrPostNotFound) {
			t.Fatalf("post %d should be hidden: %v", id, err)
		}
	}

	// Вторая картинка чужая. Транзакция должна откатить и саму публикацию, и первую привязку.
	quantity := 0
	input := model.NewPost{Type: "product", Title: "Плед", Quantity: &quantity, ImageIDs: []int64{2, 4}}
	_, err = uc.CreatePost(ctx, 1, input)
	var field *usecase.PostFieldError
	if !errors.As(err, &field) || field.Field != "imageIds" || len(get("1/posts?type=product", 200).Items) != 0 {
		t.Fatalf("expected rollback: %v", err)
	}
	input.ImageIDs = []int64{3, 2}
	product, err := uc.CreatePost(ctx, 1, input)
	if err != nil || product.Status != "active" || product.InStock == nil || *product.InStock ||
		len(product.Images) != 2 || product.Images[0].ID != 3 || product.Images[1].ID != 2 {
		t.Fatalf("created product: %+v, %v", product, err)
	}
	saved, err := uc.PostByID(ctx, product.ID)
	if err != nil || saved.Title != "Плед" || saved.Author.ID != 1 {
		t.Fatalf("saved product: %+v, %v", saved, err)
	}
}

// Пока PATCH в роутере остаётся заглушкой, проверяем путь от JSON через
// usecase до PostgreSQL. У каждого теста свой набор временных таблиц.
func TestUpdatePostPostgreSQL(t *testing.T) {
	db := newPostsTestDB(t)
	cfg := config.Config{}
	uc := usecase.New(storage.New(db, cfg), cfg)
	ctx := t.Context()
	update := func(t *testing.T, id, userID int64, role, body string) (model.Post, error) {
		t.Helper()
		var patch model.UpdatePost
		if err := json.Unmarshal([]byte(body), &patch); err != nil {
			t.Fatal(err)
		}
		return uc.UpdatePost(ctx, id, userID, role, patch)
	}
	wantField := func(t *testing.T, err error, name string) {
		t.Helper()
		var field *usecase.PostFieldError
		if !errors.As(err, &field) || field.Field != name {
			t.Fatalf("expected error on %s, got %v", name, err)
		}
	}

	t.Run("access", func(t *testing.T) {
		for _, tc := range []struct {
			id   int64
			want error
		}{
			{1, usecase.ErrPostForbidden},
			{3, usecase.ErrPostNotFound}, // Чужой черновик.
			{4, usecase.ErrPostNotFound}, // Удалённая запись.
			{999, usecase.ErrPostNotFound},
		} {
			_, err := update(t, tc.id, 2, "user", `{"title":"Чужой пост"}`)
			if !errors.Is(err, tc.want) {
				t.Fatalf("post %d: want %v, got %v", tc.id, tc.want, err)
			}
		}
		post, err := update(t, 3, 2, "admin", `{"title":"Обновлённый черновик"}`)
		if err != nil || post.Title != "Обновлённый черновик" || post.Author.ID != 1 || post.Status != "draft" || post.UpdatedAt == nil {
			t.Fatalf("admin update: %+v, %v", post, err)
		}
	})

	t.Run("order", func(t *testing.T) {
		post, err := update(t, 2, 1, "user", `{"status":"active","desiredPayment":null,"desiredDeadline":"2027-01-15"}`)
		if err != nil || post.DesiredPayment != nil || post.DesiredDeadline == nil || *post.DesiredDeadline != "2027-01-15" {
			t.Fatalf("order update: %+v, %v", post, err)
		}
	})

	t.Run("product status and stock", func(t *testing.T) {
		draft, err := uc.CreatePost(ctx, 1, model.NewPost{Type: "product", Title: "Плед", Status: "draft"})
		if err != nil {
			t.Fatal(err)
		}
		// В публичной модели остаток равен 0, в таблице он пока NULL.
		_, err = update(t, draft.ID, 1, "user", `{"status":"active"}`)
		wantField(t, err, "quantity")
		post, err := update(t, draft.ID, 1, "user", `{"status":"active","quantity":5,"price":1200.50}`)
		if err != nil || post.Quantity == nil || *post.Quantity != 5 || post.InStock == nil || !*post.InStock {
			t.Fatalf("activate product: %+v, %v", post, err)
		}
		post, err = update(t, draft.ID, 1, "user", `{"status":"archived"}`)
		if err != nil || post.Status != "archived" || post.Quantity == nil || *post.Quantity != 0 || post.InStock == nil || *post.InStock {
			t.Fatalf("archive product: %+v, %v", post, err)
		}
		_, err = update(t, draft.ID, 1, "user", `{"status":"active"}`)
		wantField(t, err, "quantity")
		post, err = update(t, draft.ID, 1, "user", `{"status":"active","quantity":0}`)
		if err != nil || post.Status != "active" || post.Price == nil || *post.Price != 1200.50 {
			t.Fatalf("restore product: %+v, %v", post, err)
		}
	})

	t.Run("images and rollback", func(t *testing.T) {
		quantity := 3
		product, err := uc.CreatePost(ctx, 1, model.NewPost{
			Type: "product", Title: "Чашка", Quantity: &quantity, ImageIDs: []int64{2, 3},
		})
		if err != nil {
			t.Fatal(err)
		}
		before, err := update(t, product.ID, 1, "user", `{"imageIds":[3,2]}`)
		if err != nil || len(before.Images) != 2 || before.Images[0].ID != 3 || before.Images[1].ID != 2 {
			t.Fatalf("image order: %+v, %v", before, err)
		}
		// Вторая картинка принадлежит другому пользователю. К моменту отказа
		// уже изменены две таблицы и привязана первая картинка.
		_, err = update(t, product.ID, 1, "user", `{"title":"Ошибка","quantity":9,"imageIds":[2,4]}`)
		wantField(t, err, "imageIds")
		after, err := uc.PostByID(ctx, product.ID)
		if err != nil || !reflect.DeepEqual(before, after) {
			t.Fatalf("rollback: before %+v, after %+v, error %v", before, after, err)
		}
		// Нельзя забрать изображение другого поста или использовать аватар.
		_, err = update(t, 1, 1, "user", `{"imageIds":[2]}`)
		wantField(t, err, "imageIds")
		_, err = update(t, 1, 1, "user", `{"imageIds":[1]}`)
		wantField(t, err, "imageIds")
		kept, err := update(t, product.ID, 2, "admin", `{"description":"Синий узор"}`)
		if err != nil || !reflect.DeepEqual(kept.Images, before.Images) {
			t.Fatalf("omitted imageIds: %+v, %v", kept, err)
		}
		cleared, err := update(t, product.ID, 1, "user", `{"imageIds":[],"description":null}`)
		if err != nil || cleared.Description != nil || cleared.Images == nil || len(cleared.Images) != 0 {
			t.Fatalf("clear: %+v, %v", cleared, err)
		}
		other, err := update(t, 1, 1, "user", `{"imageIds":[2]}`)
		if err != nil || len(other.Images) != 1 || other.Images[0].ID != 2 {
			t.Fatalf("reuse detached image: %+v, %v", other, err)
		}
	})
}
