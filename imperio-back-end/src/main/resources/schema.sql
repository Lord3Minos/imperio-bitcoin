CREATE TABLE IF NOT EXISTS editorial_credentials (
 account_id UUID PRIMARY KEY, rank_name VARCHAR(16) DEFAULT 'CIVIS' NOT NULL CHECK(rank_name IN ('CIVIS','CENTURIO','IMPERATOR')),
 founder_slot INT GENERATED ALWAYS AS (CASE WHEN rank_name='IMPERATOR' THEN 1 ELSE NULL END) UNIQUE
);
CREATE TABLE IF NOT EXISTS author_profiles (
 id VARCHAR(100) PRIMARY KEY, name_key VARCHAR(120) UNIQUE NOT NULL, public_name VARCHAR(100) NOT NULL,
 account_id UUID REFERENCES editorial_credentials(account_id), biography VARCHAR(3000) DEFAULT '' NOT NULL,
 details CHARACTER LARGE OBJECT DEFAULT '{}' NOT NULL
);
CREATE INDEX IF NOT EXISTS author_account ON author_profiles(account_id);
CREATE TABLE IF NOT EXISTS competence_areas (id VARCHAR(32) PRIMARY KEY, label VARCHAR(80) NOT NULL);
CREATE TABLE IF NOT EXISTS credential_areas (
 account_id UUID REFERENCES editorial_credentials(account_id), area VARCHAR(32) REFERENCES competence_areas(id),
 PRIMARY KEY(account_id,area)
);
CREATE TABLE IF NOT EXISTS institutional_audit (
 id UUID PRIMARY KEY, actor UUID NOT NULL, operation VARCHAR(64) NOT NULL, subject VARCHAR(160) NOT NULL,
 occurred_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE IF NOT EXISTS historical_imports(name VARCHAR(40) PRIMARY KEY);


CREATE TABLE IF NOT EXISTS author_avatars (
    author_id VARCHAR(100) PRIMARY KEY REFERENCES author_profiles(id),
    content_type VARCHAR(32) NOT NULL,
    content BINARY LARGE OBJECT NOT NULL
);


ALTER TABLE author_profiles
ADD CONSTRAINT IF NOT EXISTS author_reserved_names CHECK (
    (name_key <> 'arthur sandes' OR id = 'arthur')
    AND
    (name_key <> 'imperivm bitcoin' OR id = 'imperivm')
    AND
    (name_key <> 'imperio bitcoin' OR id = 'imperivm')
);
