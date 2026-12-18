package storage

import (
	"context"
	"errors"

	"backend/internal/model"

	"github.com/jmoiron/sqlx"
)

var ErrImageUnavailable = errors.New("изображение недоступно для прикрепления")

// CreatePost понадобится после подключения авторизации. Все записи сохраняем
// в одной транзакции. Если, например, не найдётся картинка, отменится и создание поста.
func (s *Storage) CreatePost(ctx context.Context, authorID int64, input model.NewPost) (model.Post, error) {
	tx, err := s.db.BeginTxx(ctx, nil)
	if err != nil {
		return model.Post{}, err
	}
	// После успешного Commit откатывать уже нечего. При раннем return откат обязателен.
	defer func() { _ = tx.Rollback() }()

	var id int64
	err = tx.GetContext(ctx, &id, `
		INSERT INTO "Posts" ("AuthorID", "Type", "Status", "Title", "Description", "created")
		SELECT "UserID", $2, $3, NULLIF($4, ''), $5, CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
		FROM "Users" WHERE "UserID" = $1 AND "deleted" IS NULL
		RETURNING "PostID"`, authorID, input.Type, input.Status, input.Title, input.Description)
	if err != nil {
		return model.Post{}, err
	}

	// У идеи все данные уже в Posts. Для товара и заказа нужны ещё их собственные поля.
	switch input.Type {
	case "product":
		_, err = tx.ExecContext(ctx, `INSERT INTO "Products" ("PostID", "Price", "Quantity")
			VALUES ($1, $2, $3)`, id, input.Price, input.Quantity)
	case "order":
		_, err = tx.ExecContext(ctx, `INSERT INTO "Orders" ("PostID", "DesiredDeadline", "DesiredPayment")
			VALUES ($1, $2, $3)`, id, input.DesiredDeadline, input.DesiredPayment)
	}
	if err != nil {
		return model.Post{}, err
	}

	if err := attachPostImages(ctx, tx, id, authorID, input.ImageIDs); err != nil {
		return model.Post{}, err
	}
	post, err := savedPost(ctx, tx, id, authorID)
	if err != nil {
		return model.Post{}, err
	}
	if err := tx.Commit(); err != nil {
		return model.Post{}, err
	}
	return post, nil
}

// attachPostImages используется и при создании, и при редактировании поста.
// Все операции выполняются через тот же tx, что и запись самого поста.
func attachPostImages(ctx context.Context, tx *sqlx.Tx, id, authorID int64, imageIDs []int64) error {
	// Позиция в массиве определяет порядок показа. Проверяем владельца и
	// прикрепляем изображение одним UPDATE, чтобы не занять чужой файл.
	for position, imageID := range imageIDs {
		result, err := tx.ExecContext(ctx, `
			UPDATE "Images" SET "PostID" = $1, "Position" = $2
			WHERE "ImageID" = $3 AND "UploaderID" = $4 AND "deleted" IS NULL
				AND "PostID" IS NULL AND "MessageID" IS NULL
				AND NOT EXISTS (SELECT 1 FROM "Users" WHERE "AvatarID" = $3)`,
			id, position, imageID, authorID)
		if err != nil {
			return err
		}
		count, err := result.RowsAffected()
		if err != nil {
			return err
		}
		if count == 0 {
			return ErrImageUnavailable
		}
	}
	return nil
}

// savedPost читает результат внутри транзакции до Commit. Здесь доступен
// и черновик, поскольку право на запись уже проверено.
func savedPost(ctx context.Context, tx *sqlx.Tx, id, authorID int64) (model.Post, error) {
	var row postRow
	err := tx.GetContext(ctx, &row, selectPosts+` AND p."PostID" = $1 AND p."AuthorID" = $2`, id, authorID)
	if err != nil {
		return model.Post{}, err
	}
	return row.post()
}
