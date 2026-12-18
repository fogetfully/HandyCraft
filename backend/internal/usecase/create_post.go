package usecase

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"strings"
	"time"
	"unicode/utf8"

	"backend/internal/model"
	"backend/internal/storage"
)

// CreatePost пока не вызывается из HTTP. Когда появится авторизация,
// обработчик передаст сюда проверенный ID пользователя и данные из JSON.
func (u *Usecase) CreatePost(ctx context.Context, authorID int64, input model.NewPost) (model.Post, error) {
	if authorID <= 0 {
		return model.Post{}, ErrUserNotFound
	}
	if input.Status == "" {
		input.Status = "active"
	}
	input.Title = strings.TrimSpace(input.Title)
	if err := validatePost(input); err != nil {
		return model.Post{}, err
	}

	post, err := u.store.CreatePost(ctx, authorID, input)
	if errors.Is(err, sql.ErrNoRows) {
		return model.Post{}, ErrUserNotFound
	}
	if errors.Is(err, storage.ErrImageUnavailable) {
		return model.Post{}, &PostFieldError{"imageIds", "Нельзя прикрепить выбранное изображение"}
	}
	return post, err
}

// validatePost проверяет данные до записи в базу. Обязательные поля зависят
// от типа и статуса публикации. Например, товар можно сохранить как черновик
// без остатка, а для публикации нужно указать quantity, даже если оно равно 0.
// Возвращаем ошибку первого неподходящего поля или nil, если все проверки прошли.
func validatePost(p model.NewPost) error {
	if !validPostType(p.Type) {
		return &PostFieldError{"type", "Выберите idea, product или order"}
	}
	if p.Status != "draft" && p.Status != "active" {
		return &PostFieldError{"status", "При создании доступны только draft и active"}
	}
	return validatePostFields(p)
}

// validatePostFields проверяет общие для создания и редактирования правила.
// Допустимость самого статуса проверяем отдельно — у POST и PATCH разные условия.
func validatePostFields(p model.NewPost) error {
	if p.Status == "active" && p.Title == "" {
		return &PostFieldError{"title", "Укажите название активной публикации"}
	}
	// len считает байты. Для русского текста считаем символы, иначе лимит сработает раньше.
	if utf8.RuneCountInString(p.Title) > 100 {
		return &PostFieldError{"title", "Не более 100 символов"}
	}
	if p.Description != nil && utf8.RuneCountInString(*p.Description) > 5000 {
		return &PostFieldError{"description", "Не более 5000 символов"}
	}
	if len(p.ImageIDs) > 10 {
		return &PostFieldError{"imageIds", "Можно добавить не более 10 изображений"}
	}
	seen := make(map[int64]bool)
	for _, id := range p.ImageIDs {
		if id <= 0 || id > math.MaxInt32 || seen[id] {
			return &PostFieldError{"imageIds", "Проверьте номера изображений и уберите повторы"}
		}
		seen[id] = true
	}

	// В PostgreSQL остаток хранится как integer, а суммы — как decimal(12,2).
	if p.Quantity != nil {
		if p.Type != "product" || *p.Quantity < 0 || *p.Quantity > math.MaxInt32 {
			return &PostFieldError{"quantity", "Укажите неотрицательный остаток только для товара"}
		}
	} else if p.Type == "product" && p.Status == "active" {
		// Нулевой остаток допустим. Отсутствие поля и число 0 — разные случаи.
		return &PostFieldError{"quantity", "Укажите остаток товара"}
	}
	if p.Price != nil && (p.Type != "product" || *p.Price < 0 || *p.Price > 9999999999.99) {
		return &PostFieldError{"price", "Проверьте цену товара"}
	}
	if p.DesiredPayment != nil && (p.Type != "order" || *p.DesiredPayment < 0 || *p.DesiredPayment > 9999999999.99) {
		return &PostFieldError{"desiredPayment", "Проверьте оплату заказа"}
	}
	if p.DesiredDeadline != nil {
		if _, err := time.Parse(time.DateOnly, *p.DesiredDeadline); err != nil || p.Type != "order" {
			return &PostFieldError{"desiredDeadline", "Укажите дату заказа в формате ГГГГ-ММ-ДД"}
		}
	}
	return nil
}
