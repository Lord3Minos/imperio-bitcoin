CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY,
    username VARCHAR(32) NOT NULL UNIQUE,
    public_address VARCHAR(42),
    salt BINARY(16),
    mnemonic_hash BINARY(32)
);

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS public_address VARCHAR(42);
ALTER TABLE accounts ALTER COLUMN salt DROP NOT NULL;
ALTER TABLE accounts ALTER COLUMN mnemonic_hash DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_public_address ON accounts(public_address);

CREATE TABLE IF NOT EXISTS auth_challenges (
    nonce VARCHAR(43) PRIMARY KEY,
    username VARCHAR(32) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS auth_challenges_expiration ON auth_challenges(expires_at);

CREATE TABLE IF NOT EXISTS jwt_key (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    secret BINARY(32) NOT NULL DEFAULT SECURE_RAND(32)
);

MERGE INTO jwt_key AS stored
USING (VALUES (1)) AS initial(id) ON stored.id = initial.id
WHEN NOT MATCHED THEN INSERT (id) VALUES (initial.id);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash BINARY(32) PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS username_key VARCHAR(32) GENERATED ALWAYS AS (LOWER(TRIM(username)));
CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_key ON accounts(username_key);
CREATE TABLE IF NOT EXISTS founding_account (
    singleton INTEGER PRIMARY KEY CHECK (singleton=1),
    account_id UUID NOT NULL UNIQUE REFERENCES accounts(id)
);
