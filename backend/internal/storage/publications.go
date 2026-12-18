package storage

import (
	"context"
	"encoding/json"
	"time"

	"backend/internal/model"
)

// Фильтры уже проверены в usecase. Нулевой AuthorID означает общую ленту.
type PublicationFilter struct {
	AuthorID           int64
	Type, Status, City string
	BeforeTime         *time.Time
	BeforeID           int64
	Limit              int
}

// UserExists помогает отличить пустой профиль от отсутствующего пользователя.
// SELECT EXISTS возвращает true, если есть хотя бы одна подходящая строка.
// Пользователя с отметкой об удалении считаем отсутствующим.
func (s *Storage) UserExists(ctx context.Context, id int64) (bool, error) {
	var exists bool
	err := s.db.GetContext(ctx, &exists, `SELECT EXISTS (
		SELECT 1 FROM "Users" WHERE "UserID" = $1 AND "deleted" IS NULL
	)`, id)
	return exists, err
}

// LEFT JOIN сохраняет в результате и идеи, у которых нет записи в Products или Orders.
// Вложенный запрос собирает картинки в один массив, чтобы каждая публикация
// занимала ровно одну строку и LIMIT считал публикации, а не фотографии.
const selectPublications = `
	SELECT p."PostID" AS id, p."Type" AS type, p."Status" AS status,
		u."UserID" AS "author.id", u."Name" AS "author.name",
		COALESCE(p."Title", '') AS title, p."Description" AS description,
		p."LikesCount" AS likes_count, p."CommentsCount" AS comments_count,
		p."created" AS created_at, p."updated" AS updated_at,
		pr."Price" AS price,
		CASE WHEN p."Type" = 'product' THEN COALESCE(pr."Quantity", 0) END AS quantity,
		CASE WHEN p."Type" = 'product' THEN COALESCE(pr."Quantity", 0) > 0 END AS in_stock,
		to_char(o."DesiredDeadline", 'YYYY-MM-DD') AS desired_deadline,
		o."DesiredPayment" AS desired_payment,
		CASE WHEN a."ImageID" IS NOT NULL THEN json_build_object(
			'id', a."ImageID", 'url', a."StorageKey", 'width', a."Width", 'height', a."Height"
		) END AS avatar_json,
		COALESCE((
			SELECT json_agg(json_build_object(
				'id', i."ImageID", 'url', i."StorageKey", 'width', i."Width", 'height', i."Height"
			) ORDER BY i."Position", i."ImageID")
			FROM "Images" i
			WHERE i."PostID" = p."PostID" AND i."deleted" IS NULL AND i."MessageID" IS NULL
		), '[]'::json) AS images_json
	FROM "Posts" p
	JOIN "Users" u ON u."UserID" = p."AuthorID"
	LEFT JOIN "Images" a ON a."ImageID" = u."AvatarID" AND a."deleted" IS NULL
	LEFT JOIN "Products" pr ON pr."PostID" = p."PostID" AND p."Type" = 'product'
	LEFT JOIN "Orders" o ON o."PostID" = p."PostID" AND p."Type" = 'order'
	WHERE p."deleted" IS NULL AND u."deleted" IS NULL
`

// sqlx заполняет простые поля структуры сам. Два вложенных JSON-значения
// разбираем отдельно. Пока сервис файлов не подключён, StorageKey должен содержать URL.
type publicationRow struct {
	model.Publication
	ImagesJSON []byte `db:"images_json"`
	AvatarJSON []byte `db:"avatar_json"`
}

// publication превращает строку результата SQL в публикацию. json.Unmarshal разбирает
// массив изображений и, если у автора есть аватар, заполняет поле Author.Avatar.
func (r publicationRow) publication() (model.Publication, error) {
	if err := json.Unmarshal(r.ImagesJSON, &r.Images); err != nil {
		return model.Publication{}, err
	}
	if r.AvatarJSON != nil {
		if err := json.Unmarshal(r.AvatarJSON, &r.Author.Avatar); err != nil {
			return model.Publication{}, err
		}
	}
	return r.Publication, nil
}

// ListPublications выбирает видимые гостю публикации от новых к старым.
// Для следующей страницы сравниваем пару (время, ID) с последней записью
// предыдущей страницы. Так записи с одинаковым временем не потеряются.
func (s *Storage) ListPublications(ctx context.Context, f PublicationFilter) ([]model.Publication, error) {
	// Значения передаём отдельными аргументами. PostgreSQL подставляет их в $1, $2 и т.д.
	// Даже при явном фильтре status=draft гостю нельзя показать черновики.
	const query = selectPublications + `
		AND p."Status" IN ('active', 'archived')
		AND ($1::bigint = 0 OR p."AuthorID" = $1)
		AND ($2::text = '' OR p."Type" = $2)
		AND ($3::text = '' OR p."Status" = $3)
		AND ($4::text = '' OR u."city" = $4)
		AND ($5::timestamp IS NULL OR (p."created", p."PostID") < ($5, $6::bigint))
		ORDER BY p."created" DESC, p."PostID" DESC
		LIMIT $7`
	var rows []publicationRow
	err := s.db.SelectContext(ctx, &rows, query, f.AuthorID, f.Type, f.Status,
		f.City, f.BeforeTime, f.BeforeID, f.Limit)
	if err != nil {
		return nil, err
	}

	// Пустую страницу кодируем как [], чтобы фронтенд всегда получал массив.
	publications := make([]model.Publication, 0, len(rows))
	for _, row := range rows {
		publication, err := row.publication()
		if err != nil {
			return nil, err
		}
		publications = append(publications, publication)
	}
	return publications, nil
}

// PublicationByID ищет одну активную или архивную публикацию по ID.
// Если подходящей строки нет, GetContext возвращает ошибку sql.ErrNoRows.
func (s *Storage) PublicationByID(ctx context.Context, id int64) (model.Publication, error) {
	var row publicationRow
	const query = selectPublications + ` AND p."PostID" = $1 AND p."Status" IN ('active', 'archived')`
	if err := s.db.GetContext(ctx, &row, query, id); err != nil {
		return model.Publication{}, err
	}
	return row.publication()
}
