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

// CreatePublication пока не вызывается из HTTP. Когда появится авторизация,
// обработчик передаст сюда проверенный ID пользователя и данные из JSON.
func (u *Usecase) CreatePublication(ctx context.Context, authorID int64, input model.NewPublication) (model.Publication, error) {
	if authorID <= 0 {
		return model.Publication{}, ErrUserNotFound
	}
	if input.Status == "" {
		input.Status = "active"
	}
	input.Title = strings.TrimSpace(input.Title)
	if err := validatePublication(input); err != nil {
		return model.Publication{}, err
	}

	publication, err := u.store.CreatePublication(ctx, authorID, input)
	if errors.Is(err, sql.ErrNoRows) {
		return model.Publication{}, ErrUserNotFound
	}
	if errors.Is(err, storage.ErrImageUnavailable) {
		return model.Publication{}, &PublicationFieldError{"imageIds", "Нельзя прикрепить выбранное изображение"}
	}
	return publication, err
}

// validatePublication проверяет данные до записи в базу. Обязательные поля зависят
// от типа и статуса публикации. Например, товар можно сохранить как черновик
// без остатка, а для публикации нужно указать quantity, даже если оно равно 0.
// Возвращаем ошибку первого неподходящего поля или nil, если все проверки прошли.
func validatePublication(p model.NewPublication) error {
	if !validPublicationType(p.Type) {
		return &PublicationFieldError{"type", "Выберите idea, product или order"}
	}
	if p.Status != "draft" && p.Status != "active" {
		return &PublicationFieldError{"status", "При создании доступны только draft и active"}
	}
	if p.Status == "active" && p.Title == "" {
		return &PublicationFieldError{"title", "Укажите название активной публикации"}
	}
	// len считает байты. Для русского текста считаем символы, иначе лимит сработает раньше.
	if utf8.RuneCountInString(p.Title) > 100 {
		return &PublicationFieldError{"title", "Не более 100 символов"}
	}
	if p.Description != nil && utf8.RuneCountInString(*p.Description) > 5000 {
		return &PublicationFieldError{"description", "Не более 5000 символов"}
	}
	if len(p.ImageIDs) > 10 {
		return &PublicationFieldError{"imageIds", "Можно добавить не более 10 изображений"}
	}
	seen := make(map[int64]bool)
	for _, id := range p.ImageIDs {
		if id <= 0 || id > math.MaxInt32 || seen[id] {
			return &PublicationFieldError{"imageIds", "Проверьте номера изображений и уберите повторы"}
		}
		seen[id] = true
	}

	// В PostgreSQL остаток хранится как integer, а суммы — как decimal(12,2).
	if p.Quantity != nil {
		if p.Type != "product" || *p.Quantity < 0 || *p.Quantity > math.MaxInt32 {
			return &PublicationFieldError{"quantity", "Укажите неотрицательный остаток только для товара"}
		}
	} else if p.Type == "product" && p.Status == "active" {
		// Нулевой остаток допустим. Отсутствие поля и число 0 — разные случаи.
		return &PublicationFieldError{"quantity", "Укажите остаток товара"}
	}
	if p.Price != nil && (p.Type != "product" || *p.Price < 0 || *p.Price > 9999999999.99) {
		return &PublicationFieldError{"price", "Проверьте цену товара"}
	}
	if p.DesiredPayment != nil && (p.Type != "order" || *p.DesiredPayment < 0 || *p.DesiredPayment > 9999999999.99) {
		return &PublicationFieldError{"desiredPayment", "Проверьте оплату заказа"}
	}
	if p.DesiredDeadline != nil {
		if _, err := time.Parse(time.DateOnly, *p.DesiredDeadline); err != nil || p.Type != "order" {
			return &PublicationFieldError{"desiredDeadline", "Укажите дату заказа в формате ГГГГ-ММ-ДД"}
		}
	}
	return nil
}
