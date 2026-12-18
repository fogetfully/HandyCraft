package handler

import (
	"errors"
	"net/http"
	"strconv"

	"backend/internal/usecase"

	"github.com/gin-gonic/gin"
)

// listUserPosts обрабатывает GET /api/v1/users/:userId/posts.
// ID в адресе выбирает профиль и не даёт гостю прав владельца.
func (h *Handler) listUserPosts(c *gin.Context) {
	id, ok := readPathID(c, "userId")
	if !ok {
		return
	}
	h.servePosts(c, id)
}

// readPathID берёт параметр из пути и преобразует его из строки в положительное число.
// Например, для /users/5/posts и имени "userId" результатом будет (5, true).
// При ошибке функция сама отправляет HTTP 400. Если ok == false, вызывающий
// обработчик должен завершиться, чтобы не отправить второй ответ.
func readPathID(c *gin.Context, name string) (int64, bool) {
	id, err := strconv.ParseInt(c.Param(name), 10, 64)
	if err != nil || id <= 0 {
		writeProblem(c, Problem{Status: http.StatusBadRequest, Title: "Некорректный параметр " + name})
		return 0, false
	}
	return id, true
}

// servePosts собирает фильтры из адреса запроса и передаёт их в usecase.
// При authorID == 0 запрашиваем общую ленту, иначе — публикации выбранного автора.
// Если клиент не указал limit, возвращаем до 20 публикаций.
func (h *Handler) servePosts(c *gin.Context, authorID int64) {
	limit, err := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if err != nil {
		writeProblem(c, Problem{Status: http.StatusBadRequest, Title: "limit должен быть целым числом"})
		return
	}
	query := usecase.PostQuery{Limit: limit, Type: c.Query("type"), Cursor: c.Query("cursor")}
	if authorID == 0 {
		query.City = c.Query("city")
	} else {
		query.Status = c.Query("status")
	}

	// Контекст запроса позволит остановить работу с БД, если клиент отключится.
	page, err := h.uc.ListPosts(c.Request.Context(), authorID, query)
	if err != nil {
		writePostError(c, err)
		return
	}
	c.JSON(http.StatusOK, page)
}

// writePostError переводит ошибку из usecase в HTTP-ответ в общем формате Problem.
// Для ошибок доступа используем 401 и 403, для ошибок полей — 422.
// Для остальных ошибок возвращаем 500 без внутренних подробностей.
func writePostError(c *gin.Context, err error) {
	var field *usecase.PostFieldError
	switch {
	// errors.As находит ошибку нужного типа и записывает её в field.
	case errors.As(err, &field):
		writeProblem(c, Problem{
			Status: http.StatusUnprocessableEntity, Title: "Ошибка валидации данных",
			Code: "validation_failed", Errors: []FieldError{{Field: field.Field, Message: field.Message}},
		})
	// errors.Is проверяет, совпадает ли причина с конкретной известной ошибкой.
	case errors.Is(err, usecase.ErrPostUnauthorized):
		writeProblem(c, Problem{Status: http.StatusUnauthorized, Title: "Требуется авторизация"})
	case errors.Is(err, usecase.ErrPostForbidden):
		writeProblem(c, Problem{Status: http.StatusForbidden, Title: "Нет прав на редактирование публикации"})
	case errors.Is(err, usecase.ErrUserNotFound):
		writeProblem(c, Problem{Status: http.StatusNotFound, Title: "Пользователь не найден"})
	case errors.Is(err, usecase.ErrPostNotFound):
		writeProblem(c, Problem{Status: http.StatusNotFound, Title: "Публикация не найдена"})
	default:
		// В ответ клиенту не должны попасть SQL и подробности подключения.
		writeProblem(c, Problem{Status: http.StatusInternalServerError, Title: "Не удалось выполнить запрос к публикациям"})
	}
}
