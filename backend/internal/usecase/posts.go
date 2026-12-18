package usecase

import (
	"context"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"time"
	"unicode/utf8"

	"backend/internal/model"
	"backend/internal/storage"
)

var (
	ErrUserNotFound = errors.New("пользователь не найден")
	ErrPostNotFound = errors.New("публикация не найдена")
)

// PostFieldError подсказывает клиенту, какое именно поле нужно исправить.
type PostFieldError struct {
	Field   string
	Message string
}

// Error позволяет возвращать *PostFieldError как обычную ошибку Go (интерфейс error).
// При этом обработчик может отдельно получить имя поля и текст ошибки через errors.As.
func (e *PostFieldError) Error() string {
	return e.Field + ": " + e.Message
}

// PostQuery объединяет фильтры и параметры страницы, которые handler собрал из URL.
type PostQuery struct {
	Type, Status, City string
	Cursor             string
	Limit              int
}

// Время может совпасть у двух записей. Поэтому запоминаем ещё и уникальный ID.
type postCursor struct {
	CreatedAt time.Time
	ID        int64
}

// validPostType проверяет тип публикации. Один и тот же список допустимых
// значений используем при создании публикации и при фильтрации ленты.
func validPostType(value string) bool {
	return value == "idea" || value == "product" || value == "order"
}

// ListPosts работает в режиме гостя. authorID — чей профиль открыли,
// а не ID посетителя. Значение 0 используется только для общей ленты.
func (u *Usecase) ListPosts(ctx context.Context, authorID int64, q PostQuery) (model.PostPage, error) {
	var page model.PostPage
	if q.Limit < 1 || q.Limit > 100 {
		return page, &PostFieldError{"limit", "Укажите число от 1 до 100"}
	}
	if q.Type != "" && !validPostType(q.Type) {
		return page, &PostFieldError{"type", "Допустимы idea, order и product"}
	}
	if utf8.RuneCountInString(q.City) > 50 {
		return page, &PostFieldError{"city", "Не более 50 символов"}
	}
	if authorID == 0 {
		// В общей ленте даже без фильтров показываем только активные публикации.
		q.Status = "active"
	} else if q.Status != "" && q.Status != "active" && q.Status != "archived" && q.Status != "draft" {
		return page, &PostFieldError{"status", "Неизвестный статус публикации"}
	}

	// Запрашиваем одну дополнительную запись, чтобы узнать, есть ли следующая страница.
	filter := storage.PostFilter{
		AuthorID: authorID, Status: q.Status, Type: q.Type, City: q.City, Limit: q.Limit + 1,
	}
	if q.Cursor != "" {
		data, err := base64.RawURLEncoding.DecodeString(q.Cursor)
		var cursor postCursor
		if err != nil || json.Unmarshal(data, &cursor) != nil || cursor.ID <= 0 || cursor.CreatedAt.IsZero() {
			return page, &PostFieldError{"cursor", "Некорректный курсор страницы"}
		}
		filter.BeforeTime = &cursor.CreatedAt
		filter.BeforeID = cursor.ID
	}

	posts, err := u.store.ListPosts(ctx, filter)
	if err != nil {
		return page, err
	}
	if authorID != 0 && len(posts) == 0 {
		// Пустой профиль возвращает 200 и [], а неизвестный пользователь — 404.
		exists, err := u.store.UserExists(ctx, authorID)
		if err != nil {
			return page, err
		}
		if !exists {
			return page, ErrUserNotFound
		}
	}
	if len(posts) > q.Limit {
		posts = posts[:q.Limit]
		last := posts[len(posts)-1]
		data, err := json.Marshal(postCursor{CreatedAt: last.CreatedAt, ID: last.ID})
		if err != nil {
			return page, err
		}
		next := base64.RawURLEncoding.EncodeToString(data)
		page.NextCursor = &next
	}
	page.Items = posts
	return page, nil
}

// PostByID получает одну доступную гостю публикацию.
// Ошибку базы sql.ErrNoRows заменяем на ErrPostNotFound, чтобы обработчику
// не приходилось разбираться в том, как именно хранилище ищет данные.
func (u *Usecase) PostByID(ctx context.Context, id int64) (model.Post, error) {
	post, err := u.store.PostByID(ctx, id)
	// Одинаковый ответ для чужого черновика и отсутствующей записи.
	if errors.Is(err, sql.ErrNoRows) {
		return model.Post{}, ErrPostNotFound
	}
	return post, err
}
