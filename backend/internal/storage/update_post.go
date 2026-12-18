package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"backend/internal/model"

	"github.com/jmoiron/sqlx"
)

// UpdatePost открывает транзакцию и вызывает переданную из usecase функцию
// prepare между чтением и записью. Так бизнес-правила остаются в usecase,
// а блокировка защищает данные на время проверки и сохранения.
func (s *Storage) UpdatePost(
	ctx context.Context,
	postID int64,
	prepare func(authorID int64, current model.NewPost) (model.NewPost, error),
) (model.Post, error) {
	tx, err := s.db.BeginTxx(ctx, nil)
	if err != nil {
		return model.Post{}, err
	}
	// Любая ошибка до Commit отменяет все изменения и освобождает блокировки.
	defer func() { _ = tx.Rollback() }()

	authorID, current, err := lockPost(ctx, tx, postID)
	if err != nil {
		return model.Post{}, err
	}
	next, err := prepare(authorID, current)
	if err != nil {
		return model.Post{}, err
	}
	if err := updatePostFields(ctx, tx, postID, next); err != nil {
		return model.Post{}, err
	}

	// nil означает, что imageIds в запросе не было. При явном [] выполняем
	// только отвязку. Сами файлы и записи Images остаются в хранилище.
	if next.ImageIDs != nil {
		_, err = tx.ExecContext(ctx, `
			UPDATE "Images" SET "PostID" = NULL, "Position" = NULL
			WHERE "PostID" = $1 AND "deleted" IS NULL AND "MessageID" IS NULL`, postID)
		if err != nil {
			return model.Post{}, err
		}
		// Даже при правке администратором проверяем владельца файлов по автору поста.
		// Если одна картинка недоступна, Rollback восстановит и прежний порядок.
		if err := attachPostImages(ctx, tx, postID, authorID, next.ImageIDs); err != nil {
			return model.Post{}, err
		}
	}

	post, err := savedPost(ctx, tx, postID, authorID)
	if err != nil {
		return model.Post{}, err
	}
	if err := tx.Commit(); err != nil {
		return model.Post{}, err
	}
	return post, nil
}

// lockPost блокирует сначала пост, затем связанную строку товара или заказа.
// Другой редактор дождётся окончания транзакции и прочитает свежие значения.
func lockPost(ctx context.Context, tx *sqlx.Tx, postID int64) (int64, model.NewPost, error) {
	var authorID int64
	var current model.NewPost
	// FOR UPDATE OF p блокирует только строку Posts, без блокировки профиля.
	// Фильтра по статусу здесь нет, чтобы автор мог редактировать черновик.
	err := tx.QueryRowxContext(ctx, `
		SELECT p."AuthorID", p."Type", p."Status", COALESCE(p."Title", ''), p."Description"
		FROM "Posts" p JOIN "Users" u ON u."UserID" = p."AuthorID"
		WHERE p."PostID" = $1 AND p."deleted" IS NULL AND u."deleted" IS NULL
		FOR UPDATE OF p`, postID).Scan(&authorID, &current.Type, &current.Status, &current.Title, &current.Description)
	if err != nil {
		return 0, model.NewPost{}, err
	}

	// В отличие от публичной выдачи, сохраняем NULL в Quantity. Черновик
	// товара без остатка нельзя опубликовать, а с явно указанным нулём можно.
	switch current.Type {
	case "product":
		err = tx.QueryRowxContext(ctx, `
			SELECT "Price", "Quantity" FROM "Products" WHERE "PostID" = $1 FOR UPDATE`,
			postID).Scan(&current.Price, &current.Quantity)
	case "order":
		err = tx.QueryRowxContext(ctx, `
			SELECT to_char("DesiredDeadline", 'YYYY-MM-DD'), "DesiredPayment"
			FROM "Orders" WHERE "PostID" = $1 FOR UPDATE`,
			postID).Scan(&current.DesiredDeadline, &current.DesiredPayment)
	}
	if errors.Is(err, sql.ErrNoRows) {
		// Пост существует. Отсутствие его обязательной связанной строки — ошибка данных.
		return 0, model.NewPost{}, fmt.Errorf("нет данных %s для поста %d", current.Type, postID)
	}
	return authorID, current, err
}

// updatePostFields записывает уже проверенное состояние. Тип и автора
// в SET не включаем, они остаются прежними при любом PATCH.
func updatePostFields(ctx context.Context, tx *sqlx.Tx, postID int64, next model.NewPost) error {
	_, err := tx.ExecContext(ctx, `
		UPDATE "Posts" SET "Title" = NULLIF($2, ''), "Description" = $3,
			"Status" = $4, "updated" = clock_timestamp() AT TIME ZONE 'UTC'
		WHERE "PostID" = $1`, postID, next.Title, next.Description, next.Status)
	if err != nil {
		return err
	}
	switch next.Type {
	case "product":
		_, err = tx.ExecContext(ctx, `
			UPDATE "Products" SET "Price" = $2, "Quantity" = $3 WHERE "PostID" = $1`,
			postID, next.Price, next.Quantity)
	case "order":
		_, err = tx.ExecContext(ctx, `
			UPDATE "Orders" SET "DesiredDeadline" = $2, "DesiredPayment" = $3 WHERE "PostID" = $1`,
			postID, next.DesiredDeadline, next.DesiredPayment)
	}
	return err
}
