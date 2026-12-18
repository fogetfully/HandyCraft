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
	ErrUserNotFound        = errors.New("пользователь не найден")
	ErrPublicationNotFound = errors.New("публикация не найдена")
)

// PublicationFieldError подсказывает клиенту, какое именно поле нужно исправить.
type PublicationFieldError struct {
	Field   string
	Message string
}

// Error позволяет возвращать *PublicationFieldError как обычную ошибку Go (интерфейс error).
// При этом обработчик может отдельно получить имя поля и текст ошибки через errors.As.
func (e *PublicationFieldError) Error() string {
	return e.Field + ": " + e.Message
}

// PublicationQuery объединяет фильтры и параметры страницы, которые handler собрал из URL.
type PublicationQuery struct {
	Type, Status, City string
	Cursor             string
	Limit              int
}

// Время может совпасть у двух записей. Поэтому запоминаем ещё и уникальный ID.
type publicationCursor struct {
	CreatedAt time.Time
	ID        int64
}

// validPublicationType проверяет тип публикации. Один и тот же список допустимых
// значений используем при создании публикации и при фильтрации ленты.
func validPublicationType(value string) bool {
	return value == "idea" || value == "product" || value == "order"
}

// ListPublications работает в режиме гостя. authorID — чей профиль открыли,
// а не ID посетителя. Значение 0 используется только для общей ленты.
func (u *Usecase) ListPublications(ctx context.Context, authorID int64, q PublicationQuery) (model.PublicationPage, error) {
	var page model.PublicationPage
	if q.Limit < 1 || q.Limit > 100 {
		return page, &PublicationFieldError{"limit", "Укажите число от 1 до 100"}
	}
	if q.Type != "" && !validPublicationType(q.Type) {
		return page, &PublicationFieldError{"type", "Допустимы idea, order и product"}
	}
	if utf8.RuneCountInString(q.City) > 50 {
		return page, &PublicationFieldError{"city", "Не более 50 символов"}
	}
	if authorID == 0 {
		// В общей ленте даже без фильтров показываем только активные публикации.
		q.Status = "active"
	} else if q.Status != "" && q.Status != "active" && q.Status != "archived" && q.Status != "draft" {
		return page, &PublicationFieldError{"status", "Неизвестный статус публикации"}
	}

	// Запрашиваем одну дополнительную запись, чтобы узнать, есть ли следующая страница.
	filter := storage.PublicationFilter{
		AuthorID: authorID, Status: q.Status, Type: q.Type, City: q.City, Limit: q.Limit + 1,
	}
	if q.Cursor != "" {
		data, err := base64.RawURLEncoding.DecodeString(q.Cursor)
		var cursor publicationCursor
		if err != nil || json.Unmarshal(data, &cursor) != nil || cursor.ID <= 0 || cursor.CreatedAt.IsZero() {
			return page, &PublicationFieldError{"cursor", "Некорректный курсор страницы"}
		}
		filter.BeforeTime = &cursor.CreatedAt
		filter.BeforeID = cursor.ID
	}

	publications, err := u.store.ListPublications(ctx, filter)
	if err != nil {
		return page, err
	}
	if authorID != 0 && len(publications) == 0 {
		// Пустой профиль возвращает 200 и [], а неизвестный пользователь — 404.
		exists, err := u.store.UserExists(ctx, authorID)
		if err != nil {
			return page, err
		}
		if !exists {
			return page, ErrUserNotFound
		}
	}
	if len(publications) > q.Limit {
		publications = publications[:q.Limit]
		last := publications[len(publications)-1]
		data, err := json.Marshal(publicationCursor{CreatedAt: last.CreatedAt, ID: last.ID})
		if err != nil {
			return page, err
		}
		next := base64.RawURLEncoding.EncodeToString(data)
		page.NextCursor = &next
	}
	page.Items = publications
	return page, nil
}

// PublicationByID получает одну доступную гостю публикацию.
// Ошибку базы sql.ErrNoRows заменяем на ErrPublicationNotFound, чтобы обработчику
// не приходилось разбираться в том, как именно хранилище ищет данные.
func (u *Usecase) PublicationByID(ctx context.Context, id int64) (model.Publication, error) {
	publication, err := u.store.PublicationByID(ctx, id)
	// Одинаковый ответ для чужого черновика и отсутствующей записи.
	if errors.Is(err, sql.ErrNoRows) {
		return model.Publication{}, ErrPublicationNotFound
	}
	return publication, err
}
