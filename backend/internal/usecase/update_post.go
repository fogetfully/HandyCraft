package usecase

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"strings"

	"backend/internal/model"
	"backend/internal/storage"
)

var (
	ErrPostUnauthorized = errors.New("требуется авторизация")
	ErrPostForbidden    = errors.New("нет прав на редактирование публикации")
)

// UpdatePost принимает ID и роль из проверенной авторизации отдельно от JSON.
// До подключения middleware этот метод вызывают только тесты.
func (u *Usecase) UpdatePost(ctx context.Context, postID, userID int64, role string, patch model.UpdatePost) (model.Post, error) {
	if userID <= 0 || (role != "user" && role != "admin") {
		return model.Post{}, ErrPostUnauthorized
	}
	// PostID в PostgreSQL имеет тип serial, то есть положительный int32.
	if postID <= 0 || postID > math.MaxInt32 {
		return model.Post{}, ErrPostNotFound
	}

	// Передаём в Storage функцию (callback). Она выполнится после блокировки
	// строки в БД и получит актуальные данные вместе с настоящим ID автора.
	// Переменные userID, role и patch доступны ей из внешней функции.
	prepare := func(authorID int64, current model.NewPost) (model.NewPost, error) {
		if err := checkPostEditor(userID, role, authorID, current.Status); err != nil {
			return model.NewPost{}, err
		}
		return preparePostUpdate(current, patch)
	}

	post, err := u.store.UpdatePost(ctx, postID, prepare)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		return model.Post{}, ErrPostNotFound
	case errors.Is(err, storage.ErrImageUnavailable):
		return model.Post{}, &PostFieldError{"imageIds", "Нельзя прикрепить выбранное изображение"}
	default:
		return post, err
	}
}

// checkPostEditor проверяет права уже авторизованного пользователя.
// Чужой черновик скрываем так же, как при чтении по ID.
func checkPostEditor(userID int64, role string, authorID int64, status string) error {
	if userID == authorID || role == "admin" {
		return nil
	}
	if status == "draft" {
		return ErrPostNotFound
	}
	return ErrPostForbidden
}

// preparePostUpdate собирает итоговые поля поста перед сохранением.
// current содержит данные из БД в том же формате, что и при создании.
// У черновика важно сохранить Quantity == nil, если остаток ещё не задавали.
func preparePostUpdate(current model.NewPost, patch model.UpdatePost) (model.NewPost, error) {
	// Работаем с копией. Заменяем указатели целиком, чтобы при ошибке
	// не изменить данные, на которые указывает исходная структура.
	next := current
	if patch.Status.Present {
		if patch.Status.Value == nil {
			return model.NewPost{}, &PostFieldError{"status", "Статус не может быть null"}
		}
		next.Status = *patch.Status.Value
	}
	if err := validatePostStatusChange(current.Status, next.Status); err != nil {
		return model.NewPost{}, err
	}

	if patch.Title.Present {
		if patch.Title.Value == nil || strings.TrimSpace(*patch.Title.Value) == "" {
			return model.NewPost{}, &PostFieldError{"title", "Укажите непустое название"}
		}
		next.Title = strings.TrimSpace(*patch.Title.Value)
	}
	if patch.Description.Present {
		// Явный null очищает описание. Если ключа нет, сохраняется прежний текст.
		next.Description = patch.Description.Value
	}
	if patch.ImageIDs.Present {
		if patch.ImageIDs.Value == nil {
			return model.NewPost{}, &PostFieldError{"imageIds", "Для удаления всех изображений передайте пустой массив"}
		}
		next.ImageIDs = *patch.ImageIDs.Value
	}

	// Проверяем именно присутствие поля. Даже price: null неприменимо к идее.
	if patch.Price.Present {
		if current.Type != "product" {
			return model.NewPost{}, &PostFieldError{"price", "Цена доступна только для товара"}
		}
		next.Price = patch.Price.Value
	}
	if patch.Quantity.Present {
		if patch.Quantity.Value == nil {
			return model.NewPost{}, &PostFieldError{"quantity", "Остаток не может быть null"}
		}
		next.Quantity = patch.Quantity.Value
	}
	if patch.DesiredDeadline.Present {
		if current.Type != "order" {
			return model.NewPost{}, &PostFieldError{"desiredDeadline", "Срок доступен только для заказа"}
		}
		next.DesiredDeadline = patch.DesiredDeadline.Value
	}
	if patch.DesiredPayment.Present {
		if current.Type != "order" {
			return model.NewPost{}, &PostFieldError{"desiredPayment", "Желаемая оплата доступна только для заказа"}
		}
		next.DesiredPayment = patch.DesiredPayment.Value
	}

	// Для публикации черновика подойдут и ранее сохранённые название и остаток.
	// При возврате из архива прежний ноль не заменяет новое значение из запроса.
	if current.Type == "product" && current.Status == "archived" && next.Status == "active" && !patch.Quantity.Present {
		return model.NewPost{}, &PostFieldError{"quantity", "При возврате товара из архива укажите остаток заново"}
	}
	if err := validatePostFields(next); err != nil {
		return model.NewPost{}, err
	}

	// Сначала проверяем входные данные, чтобы обнуление не скрыло ошибку
	// вроде отрицательного остатка, переданного вместе со статусом archived.
	if current.Type == "product" && current.Status == "active" && next.Status == "archived" {
		zero := 0
		next.Quantity = &zero
	}
	return next, nil
}

// validatePostStatusChange разрешает редактирование без смены статуса
// и только те переходы между разными статусами, которые описаны в OpenAPI.
func validatePostStatusChange(from, to string) error {
	switch to {
	case "draft":
		if from == "draft" {
			return nil
		}
	case "active":
		if from == "draft" || from == "active" || from == "archived" {
			return nil
		}
	case "archived":
		if from == "active" || from == "archived" {
			return nil
		}
	default:
		return &PostFieldError{"status", "Неизвестный статус публикации"}
	}
	return &PostFieldError{"status", "Переход из " + from + " в " + to + " запрещён"}
}
