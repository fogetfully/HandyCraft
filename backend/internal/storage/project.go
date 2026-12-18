package storage

import (
	"backend/internal/config"
	"context"
	"errors"
	"time"

	"database/sql"
	"github.com/jmoiron/sqlx"
)

type Storage struct {
	db  *sqlx.DB
	cfg config.Config
}

var ErrTokenExpired = errors.New("Время действия ссылки истекло")
var ErrTokenUndefined = errors.New("Токен не найден")

func (s *Storage) CreateUser(ctx context.Context, user NewUser) (int64, error) {
	const query = `
		INSERT INTO "Users" (
			"email", "password", "Name", "Role", "EmailVerified", "created", "updated"
		) VALUES ($1, $2, $3, $4, FALSE, $5, $6)
		RETURNING "UserID"`

	var id int64
	err := s.db.QueryRowxContext(ctx, query,
		user.Email,
		user.PasswordHash,
		user.Name,
		user.Role,
		user.CreatedAt,
		user.UpdatedAt,
	).Scan(&id)
	if err != nil {
		return -1, err
	}

	return id, nil
}

func (s *Storage) SaveToken(ctx context.Context, token VerificationToken) error {
	if s == nil || s.db == nil {
		return errors.New("database is not initialized")
	}

	const query = `INSERT INTO tokens (user_id, token_hash, expires_at)
		VALUES ($1, $2, $3)
		ON CONFLICT (user_id) DO UPDATE SET
			token_hash = EXCLUDED.token_hash,
			expires_at = EXCLUDED.expires_at`

	_, err := s.db.ExecContext(ctx, query,
		token.UserID,
		token.TokenHash,
		token.ExpiresAt,
	)

	return err
}

const refreshTokenLifetime = 30 * 24 * time.Hour

func (s *Storage) SaveRefreshToken(ctx context.Context, userID int64, tokenHash string, now time.Time) error {
	if s == nil || s.db == nil {
		return errors.New("database is not initialized")
	}

	const query = `
		INSERT INTO "refreshTokens" ("idUser", token_hash, expires_at)
		VALUES ($1, $2, $3)`

	expiresAt := now.UTC().Add(refreshTokenLifetime)
	_, err := s.db.ExecContext(ctx, query, userID, tokenHash, expiresAt)
	
	return err
}

func (s *Storage) VerifyToken(ctx context.Context, tokenHash string, now time.Time) error {
	var id int64
	var expiresAt time.Time

	const query = `SELECT user_id, expires_at FROM tokens WHERE token_hash = $1`

	if err := s.db.QueryRowxContext(ctx, query, tokenHash).Scan(&id, &expiresAt); err != nil {
		switch {
		case errors.Is(err, sql.ErrNoRows):
			return ErrTokenUndefined
		default:
			return err
		}
	}

	if expiresAt.Before(now) {
		return ErrTokenExpired
	}

	const queryUpdate = `UPDATE "Users" SET "EmailVerified" = TRUE WHERE "UserID" = $1`

	if _, err := s.db.ExecContext(ctx, queryUpdate, id); err != nil {
		return err
	}

	return nil
}

func (s *Storage) CheckEmailVerification(ctx context.Context, email string) (int64, error) {
	const query = `
		SELECT "UserID"
		FROM "Users"
		WHERE "email" = $1
		  AND "EmailVerified" = FALSE
	`

	var id int64
	err := s.db.QueryRowxContext(ctx, query, email).Scan(&id)
	return id, err
}

func (s *Storage) GetUserByEmail(ctx context.Context, email string) (UserCredentials, error) {
	const query = `
		SELECT "UserID", "Name", "password", "EmailVerified", "Role"
		FROM "Users"
		WHERE "email" = $1
	`

	var credentials UserCredentials
	err := s.db.QueryRowxContext(ctx, query, email).Scan(
		&credentials.ID,
		&credentials.Name,
		&credentials.PasswordHash,
		&credentials.EmailVerified,
		&credentials.Role,
	)
	if err != nil {
		return UserCredentials{}, err
	}

	return credentials, nil
}

type NewUser struct {
	Email           string
	PasswordHash    string
	Name            string
	Role            string
	EmailVerifiedAt *time.Time
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

type UserCredentials struct {
	ID            int64
	Name          string
	PasswordHash  string
	EmailVerified bool
	Role          string
}

type User struct {
	Email           string
	PasswordHash    string
	Name            string
	About           *string
	City            *string
	Sex             *string
	AvatarID        *int64
	Role            *string
	EmailVerifiedAt *time.Time
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

type VerificationToken struct {
	UserID    int64
	TokenHash string
	ExpiresAt time.Time
}

// New создаёт готовый экземпляр структуры Storage
func New(db *sqlx.DB, cfg config.Config) *Storage {
	return &Storage{
		db:  db,
		cfg: cfg,
	}
}
