package model

import "time"

// Post — одна публикация. db задаёт имя колонки результата SQL, json — имя поля в ответе API.
type Post struct {
	ID            int64      `db:"id" json:"id"`
	Type          string     `db:"type" json:"type"`
	Author        PostAuthor `db:"author" json:"author"`
	Title         string     `db:"title" json:"title"`
	Description   *string    `db:"description" json:"description"`
	Status        string     `db:"status" json:"status"`
	Images        []Image    `db:"-" json:"images"`
	LikesCount    int        `db:"likes_count" json:"likesCount"`
	CommentsCount int        `db:"comments_count" json:"commentsCount"`
	CreatedAt     time.Time  `db:"created_at" json:"createdAt"`
	UpdatedAt     *time.Time `db:"updated_at" json:"updatedAt"`

	// Указатели позволяют отличить отсутствующее поле от нуля или false.
	// Например, у идеи нет остатка, а товар с quantity = 0 закончился.
	Price           *float64 `db:"price" json:"price,omitempty"`
	Quantity        *int     `db:"quantity" json:"quantity,omitempty"`
	InStock         *bool    `db:"in_stock" json:"inStock,omitempty"`
	DesiredDeadline *string  `db:"desired_deadline" json:"desiredDeadline,omitempty"`
	DesiredPayment  *float64 `db:"desired_payment" json:"desiredPayment,omitempty"`
}

type PostAuthor struct {
	ID     int64  `db:"id" json:"id"`
	Name   string `db:"name" json:"name"`
	Avatar *Image `db:"-" json:"avatar,omitempty"`
}

type Image struct {
	ID     int64  `json:"id"`
	URL    string `json:"url"`
	Width  *int   `json:"width,omitempty"`
	Height *int   `json:"height,omitempty"`
}

type PostPage struct {
	Items      []Post  `json:"items"`
	NextCursor *string `json:"nextCursor"`
}

// NewPost содержит только поля, которые клиент вправе передать при создании.
// ID автора приходит отдельно из авторизации, его нельзя подменить через JSON.
type NewPost struct {
	Type            string   `json:"type"`
	Status          string   `json:"status"`
	Title           string   `json:"title"`
	Description     *string  `json:"description"`
	ImageIDs        []int64  `json:"imageIds"`
	Price           *float64 `json:"price"`
	Quantity        *int     `json:"quantity"`
	DesiredDeadline *string  `json:"desiredDeadline"`
	DesiredPayment  *float64 `json:"desiredPayment"`
}

// UpdatePost содержит изменяемые поля поста. Тип и автор задаются при создании.
// Пропущенные поля сохраняют прежние значения. Допустимость null для каждого
// переданного поля проверяет usecase по правилам редактирования поста.
type UpdatePost struct {
	Status          Optional[string]  `json:"status"`
	Title           Optional[string]  `json:"title"`
	Description     Optional[string]  `json:"description"`
	ImageIDs        Optional[[]int64] `json:"imageIds"` // Пустой массив означает «отвязать все изображения».
	Price           Optional[float64] `json:"price"`
	Quantity        Optional[int]     `json:"quantity"`
	DesiredDeadline Optional[string]  `json:"desiredDeadline"`
	DesiredPayment  Optional[float64] `json:"desiredPayment"`
}
