CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY,
    username VARCHAR(32) NOT NULL UNIQUE,
    salt BINARY(16) NOT NULL,
    mnemonic_hash BINARY(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash BINARY(32) PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);
