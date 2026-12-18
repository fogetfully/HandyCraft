CREATE TABLE "refreshTokens" (
	id BIGSERIAL PRIMARY KEY,
	"idUser" INTEGER NOT NULL REFERENCES "Users"("UserID") ON DELETE CASCADE,
	token_hash TEXT NOT NULL UNIQUE,
	expires_at TIMESTAMP NOT NULL
);

CREATE INDEX "refreshTokens_idUser_idx" ON "refreshTokens" ("idUser");
