package usecase

import (
	"backend/internal/config"
	"backend/internal/storage"
	"context"
	"time"
	"fmt"
	"net/smtp"
	"os"
	"strconv"
	"errors"

	"encoding/base64"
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

type LoginInput struct{
	Email string
	Password string
}

type UserOutput struct {
	ID    int64
	Name  string
	Email string
	Role  string
}

type AuthOutput struct {
	AccessToken string
	ExpiresIn   time.Time
	User        UserOutput
}

//!!!Структуры с ограниченными занчениями: только user/admin например
type Role string
type Sex string

var (
	ErrTokenExpired = errors.New("Время действия ссылки истекло")
	ErrTokenUndefined = errors.New("Токен не найден")	//!!!Оставить ошибки в usecase, из storage убрать
)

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
		Role:            "user",//моно вынести в iota!!!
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

	err = SendEmail(ctx, verificationURL, input.Email, id)

	return err
}

func (u *Usecase) VerifyEmail(ctx context.Context, token string) error {
	now := time.Now().UTC()
	if err := u.store.VerifyToken(ctx, HashToken(token), now); err!=nil{
		switch {
			case errors.Is(err, storage.ErrTokenUndefined):
				return ErrTokenUndefined
			case errors.Is(err, storage.ErrTokenExpired):
				return ErrTokenExpired
			default:
				return err
		}
	}

	return nil
}

func SendEmail(ctx context.Context, verificationURL, email string, userID int64) error {
	if userID <= 0 {
		return fmt.Errorf("invalid user ID")
	}
	host := os.Getenv("SMTP_HOST")
	port := os.Getenv("SMTP_PORT")
	username := os.Getenv("SMTP_USER")
	password := os.Getenv("SMTP_PASSWORD")
	from := os.Getenv("SMTP_FROM")
	if host == "" || port == "" || from == "" {
		return fmt.Errorf("SMTP_HOST, SMTP_PORT and SMTP_FROM must be set")
	}
	if _, err := strconv.Atoi(port); err != nil {
		return fmt.Errorf("invalid SMTP_PORT: %w", err)
	}

	address := host + ":" + port
	var auth smtp.Auth
	if username != "" || password != "" {
		if username == "" || password == "" {
			return fmt.Errorf("SMTP_USER and SMTP_PASSWORD must both be set")
		}
		auth = smtp.PlainAuth("", username, password, host)
	}

	message := fmt.Sprintf("To: %s\r\nSubject: Подтверждение адреса электронной почты\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nЗдравствуйте!\r\n\r\nЧтобы подтвердить адрес электронной почты, перейдите по ссылке:\r\n%s\r\n", email, verificationURL)
	return smtp.SendMail(address, auth, from, []string{email}, []byte(message))
}
//внутрь письма добавить кнопку!!!!!!!!!

func (u *Usecase) ResendVerification(ctx context.Context, email string) error{
	id, err := u.store.CheckEmailVerification(ctx, email)

	if err!=nil {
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

	err = SendEmail(ctx, verificationURL, email, id)

	return err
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

func (u *Usecase) Authenticate(ctx context.Context, input LoginInput) (AuthOutput, err) {
	credentials, err := u.store.GetUserByEmail(ctx, input.Email)
	if err!=nil {
		return err
	}

	err := bcrypt.CompareHashAndPassword(
		[]byte(credentials.PasswordHash),
		[]byte(input.Password),
	)
	if err != nil {
		return err
	}

	if credentials.EmailVerified==false {
		return err
	}

	output := AuthOutput{
		AccessToken: ,
		ExpiresIn:   time.Now().Add(900),
		User: UserOutput{
			ID: credentials.ID,
			Name: credentials.Name,
			Email: input.Emailб
			Role: credentials.Role,
		}
	}
}



//func (u *Usecase) listPublication(ctx context.Context) {
//	//
//}
//
//func (u *Usecase) publicationByID(ctx context.Context) {
//
//}
