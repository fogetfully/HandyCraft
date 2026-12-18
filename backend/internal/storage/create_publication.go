package storage

import (
	"context"
	"errors"

	"backend/internal/model"
)

var ErrImageUnavailable = errors.New("изображение недоступно для прикрепления")

// CreatePublication понадобится после подключения авторизации. Все записи сохраняем
// в одной транзакции. Если, например, не найдётся картинка, отменится и создание поста.
func (s *Storage) CreatePublication(ctx context.Context, authorID int64, input model.NewPublication) (model.Publication, error) {
	tx, err := s.db.BeginTxx(ctx, nil)
	if err != nil {
		return model.Publication{}, err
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
		return model.Publication{}, err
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
		return model.Publication{}, err
	}

	// Позиция в массиве определяет порядок показа. Проверяем владельца и
	// прикрепляем изображение одним UPDATE, чтобы не занять чужой файл.
	for position, imageID := range input.ImageIDs {
		result, err := tx.ExecContext(ctx, `
			UPDATE "Images" SET "PostID" = $1, "Position" = $2
			WHERE "ImageID" = $3 AND "UploaderID" = $4 AND "deleted" IS NULL
				AND "PostID" IS NULL AND "MessageID" IS NULL
				AND NOT EXISTS (SELECT 1 FROM "Users" WHERE "AvatarID" = $3)`,
			id, position, imageID, authorID)
		if err != nil {
			return model.Publication{}, err
		}
		count, err := result.RowsAffected()
		if err != nil {
			return model.Publication{}, err
		}
		if count == 0 {
			return model.Publication{}, ErrImageUnavailable
		}
	}

	// Здесь можно вернуть и черновик, поскольку его только что создал сам автор.
	var row publicationRow
	err = tx.GetContext(ctx, &row, selectPublications+` AND p."PostID" = $1 AND p."AuthorID" = $2`, id, authorID)
	if err != nil {
		return model.Publication{}, err
	}
	publication, err := row.publication()
	if err != nil {
		return model.Publication{}, err
	}
	if err := tx.Commit(); err != nil {
		return model.Publication{}, err
	}
	return publication, nil
}
