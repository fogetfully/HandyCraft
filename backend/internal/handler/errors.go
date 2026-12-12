package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
)

// FieldError — ошибка валидации отдельного поля запроса.
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// Problem — единый формат ответа при ошибке API.
type Problem struct {
	Type   string       `json:"type,omitempty"` // omitempty позволяет не включать пустые поля в JSON; необязательные поля
	Title  string       `json:"title"`
	Status int          `json:"status"`
	Detail string       `json:"detail,omitempty"`
	Code   string       `json:"code,omitempty"`
	Errors []FieldError `json:"errors,omitempty"`
}

// writeProblem — отправляет ошибку клиенту в едином формате.
func writeProblem(c *gin.Context, problem Problem) {
	// Устанавливаем тип содержимого согласно API-контракту.
	c.Header("Content-Type", "application/problem+json")

	// Устанавливаем HTTP-статус, отправляем JSON и прерываем цепочку обработчиков.
	c.AbortWithStatusJSON(problem.Status, problem)
}

// Recover — формирует ответ при возникновении panic.
func Recover(c *gin.Context, _ any) {
	writeProblem(c, Problem{
		Title:  "Внутренняя ошибка сервера",
		Status: http.StatusInternalServerError,
	})
}

// writeJSONBindError — обрабатывает ошибки разбора и валидации JSON.
func writeJSONBindError(c *gin.Context, err error, fieldNames map[string]string) {
	var validationErrors validator.ValidationErrors

	// Проверяем, является ли ошибка ошибкой валидации.
	if errors.As(err, &validationErrors) {
		var fieldErrors []FieldError

		for _, fieldErr := range validationErrors {
			message := "Недопустимое значение"

			// Определяем причину ошибки.
			switch fieldErr.Tag() {
			case "required":
				message = "Обязательное поле"
			case "max":
				message = "Превышена максимальная длина"
			}

			// Получаем имя поля в JSON.
			fieldName, ok := fieldNames[fieldErr.StructField()]
			if !ok {
				fieldName = fieldErr.StructField()
			}

			fieldErrors = append(fieldErrors, FieldError{
				Field:   fieldName,
				Message: message,
			})
		}

		writeProblem(c, Problem{
			Title:  "Ошибка валидации данных",
			Status: http.StatusUnprocessableEntity,
			Code:   "validation_failed",
			Errors: fieldErrors,
		})
		return
	}

	// Обрабатываем остальные ошибки привязки JSON.
	writeProblem(c, Problem{
		Title:  "Некорректное тело запроса",
		Status: http.StatusBadRequest,
	})
}
