package usecase

import (
	"backend/internal/config"
	"backend/internal/storage"
	"context"
	"time"
	"fmt"

	"base64"
    "crypto/rand"
    "encoding/hex"
	"crypto/sha256"
	"golang.org/x/crypto/bcrypt"
)

type Usecase struct {
	store *storage.Storage
	cfg   config.Config
}

type RegisterUserInput struct {
	Email     string
	Name     string
	Password string
}

type Role string
type Sex string

const RoleUser Role = "user"

type User struct {
	Email           string
	PasswordHash    string
	Name            string
	About           *string
	City            *string
	Sex             *Sex
	AvatarID        *int64
	Role            Role
	EmailVerifiedAt *time.Time
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// New создаёт готовый экземпляр структуры Usecase
func New(store *storage.Storage, cfg config.Config) *Usecase {
	return &Usecase{
		store: store,
		cfg:   cfg,
	}
}

func hashPassword(password string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword(
		[]byte(password),
		bcrypt.DefaultCost,
	)
	if err != nil {
		return "", err
	}
	return string(hash), nil
}

func (u *Usecase) RegisterUser(ctx context.Context, input RegisterUserInput) error {
	now := time.Now().UTC()
	passwordHash, err := hashPassword(input.Password)

	if err != nil {
		return err
	}

	id, err := u.store.CreateUser(ctx, storage.NewUser{
		Email:           input.Email,
		PasswordHash:    passwordHash,
		Name:            input.Name,
		Role:            string(input.Role),
		EmailVerifiedAt: nil,
		CreatedAt:       now,
		UpdatedAt:       now,
	})

	if err!=nil{
		return err
	}

	token, err := GenerateVerificationToken()
	if err!=nil {
		return err
	}

	if err:=u.store.SaveToken(ctx, storage.VerificationToken{
		UserID: id,
		TokenHash: HashToken(token),
		ExpiresAt: time.Now().Add(15 * time.Minute),
	}); err!=nil{
		return err
	}

	verificationURL := fmt.Sprintf("http://localhost:8080/api/v1/auth/verify-email?token=%s",token,)

	err = SendEmail(verificationURL, )
}

func GenerateVerificationToken() (string, error) {
    b := make([]byte, 32)

    if _, err := rand.Read(b); err != nil {
        return "", err
    }

    return base64.RawURLEncoding.EncodeToString(b), nil
}

func HashToken(token string) string {
    hash := sha256.Sum256([]byte(token))
    return hex.EncodeToString(hash[:])
}

//func (u *Usecase) listPublication(ctx context.Context) {
//	//
//}
//
//func (u *Usecase) publicationByID(ctx context.Context) {
//
//}
