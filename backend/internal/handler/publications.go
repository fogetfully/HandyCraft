package handler

import (
	"errors"
	"net/http"
	"strconv"

	"backend/internal/usecase"

	"github.com/gin-gonic/gin"
)

// listUserPublications обрабатывает GET /api/v1/users/:userId/posts.
// ID в адресе выбирает профиль и не даёт гостю прав владельца.
func (h *Handler) listUserPublications(c *gin.Context) {
	id, ok := readPathID(c, "userId")
	if !ok {
		return
	}
	h.servePublications(c, id)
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

// servePublications собирает фильтры из адреса запроса и передаёт их в usecase.
// При authorID == 0 запрашиваем общую ленту, иначе — публикации выбранного автора.
// Если клиент не указал limit, возвращаем до 20 публикаций.
func (h *Handler) servePublications(c *gin.Context, authorID int64) {
	limit, err := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if err != nil {
		writeProblem(c, Problem{Status: http.StatusBadRequest, Title: "limit должен быть целым числом"})
		return
	}
	query := usecase.PublicationQuery{Limit: limit, Type: c.Query("type"), Cursor: c.Query("cursor")}
	if authorID == 0 {
		query.City = c.Query("city")
	} else {
		query.Status = c.Query("status")
	}

	// Контекст запроса позволит остановить работу с БД, если клиент отключится.
	page, err := h.uc.ListPublications(c.Request.Context(), authorID, query)
	if err != nil {
		writePublicationError(c, err)
		return
	}
	c.JSON(http.StatusOK, page)
}

// writePublicationError переводит ошибку из usecase в HTTP-ответ в общем формате Problem.
// Ошибка поля даёт 422, отсутствие пользователя или публикации — 404.
// Для остальных ошибок возвращаем 500 без внутренних подробностей.
func writePublicationError(c *gin.Context, err error) {
	var field *usecase.PublicationFieldError
	switch {
	// errors.As находит ошибку нужного типа и записывает её в field.
	case errors.As(err, &field):
		writeProblem(c, Problem{
			Status: http.StatusUnprocessableEntity, Title: "Ошибка валидации данных",
			Code: "validation_failed", Errors: []FieldError{{Field: field.Field, Message: field.Message}},
		})
	// errors.Is проверяет, совпадает ли причина с конкретной известной ошибкой.
	case errors.Is(err, usecase.ErrUserNotFound):
		writeProblem(c, Problem{Status: http.StatusNotFound, Title: "Пользователь не найден"})
	case errors.Is(err, usecase.ErrPublicationNotFound):
		writeProblem(c, Problem{Status: http.StatusNotFound, Title: "Публикация не найдена"})
	default:
		// В ответ клиенту не должны попасть SQL и подробности подключения.
		writeProblem(c, Problem{Status: http.StatusInternalServerError, Title: "Не удалось выполнить запрос к публикациям"})
	}
}
