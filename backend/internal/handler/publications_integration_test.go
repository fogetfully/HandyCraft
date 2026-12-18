package handler

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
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
func TestPublicationsPostgreSQL(t *testing.T) {
	url := os.Getenv("PUBLICATIONS_TEST_DATABASE_URL")
	if url == "" {
		t.Skip("задайте PUBLICATIONS_TEST_DATABASE_URL для интеграционного теста")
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
		CREATE TEMP SEQUENCE test_publication_id START 100;
		ALTER TABLE pg_temp."Posts" ALTER COLUMN "PostID" SET DEFAULT nextval('test_publication_id');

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

	gin.SetMode(gin.TestMode)
	router := gin.New()
	cfg := config.Config{}
	uc := usecase.New(storage.New(db, cfg), cfg)
	RegisterRoutes(router, uc, &cfg)
	get := func(path string, status int) model.PublicationPage {
		t.Helper()
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/users/"+path, nil))
		if w.Code != status {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body)
		}
		var page model.PublicationPage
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
	feed, err := uc.ListPublications(ctx, 0, usecase.PublicationQuery{Limit: 20, City: "Москва"})
	if err != nil || len(feed.Items) != 1 || feed.Items[0].ID != 1 {
		t.Fatalf("feed: %+v, %v", feed, err)
	}
	for _, id := range []int64{3, 4, 999} {
		if _, err := uc.PublicationByID(ctx, id); !errors.Is(err, usecase.ErrPublicationNotFound) {
			t.Fatalf("publication %d should be hidden: %v", id, err)
		}
	}

	// Вторая картинка чужая. Транзакция должна откатить и саму публикацию, и первую привязку.
	quantity := 0
	input := model.NewPublication{Type: "product", Title: "Плед", Quantity: &quantity, ImageIDs: []int64{2, 4}}
	_, err = uc.CreatePublication(ctx, 1, input)
	var field *usecase.PublicationFieldError
	if !errors.As(err, &field) || field.Field != "imageIds" || len(get("1/posts?type=product", 200).Items) != 0 {
		t.Fatalf("expected rollback: %v", err)
	}
	input.ImageIDs = []int64{3, 2}
	product, err := uc.CreatePublication(ctx, 1, input)
	if err != nil || product.Status != "active" || product.InStock == nil || *product.InStock ||
		len(product.Images) != 2 || product.Images[0].ID != 3 || product.Images[1].ID != 2 {
		t.Fatalf("created product: %+v, %v", product, err)
	}
	saved, err := uc.PublicationByID(ctx, product.ID)
	if err != nil || saved.Title != "Плед" || saved.Author.ID != 1 {
		t.Fatalf("saved product: %+v, %v", saved, err)
	}
}
