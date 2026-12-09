CREATE TABLE IF NOT EXISTS editorial_accounts (
    account_id UUID PRIMARY KEY,
    username VARCHAR(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
    account_id UUID PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    bio VARCHAR(500) NOT NULL,
    photo BLOB
);

CREATE TABLE IF NOT EXISTS articles (
    id UUID PRIMARY KEY,
    slug VARCHAR(160) NOT NULL UNIQUE,
    author_id UUID NOT NULL,
    author_username VARCHAR(32) NOT NULL,
    title VARCHAR(160) NOT NULL,
    excerpt VARCHAR(300) NOT NULL,
    body CLOB NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS articles_author ON articles(author_id, published_at);

CREATE TABLE IF NOT EXISTS article_images (
    article_id UUID NOT NULL REFERENCES articles(id),
    image_number INTEGER NOT NULL,
    content_type VARCHAR(16) NOT NULL,
    content BLOB NOT NULL,
    PRIMARY KEY (article_id, image_number)
);

INSERT INTO editorial_accounts (account_id, username)
SELECT DISTINCT author_id, author_username FROM articles a
WHERE NOT EXISTS (SELECT 1 FROM editorial_accounts e WHERE e.account_id = a.author_id);

CREATE TABLE IF NOT EXISTS editorial_links (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL,
    slug VARCHAR(160) NOT NULL,
    parent_id UUID
);

CREATE INDEX IF NOT EXISTS editorial_links_owner ON editorial_links(owner_id);
ALTER TABLE editorial_links ADD COLUMN IF NOT EXISTS shared_at TIMESTAMP WITH TIME ZONE;

CREATE TABLE IF NOT EXISTS editorial_views (
    slug VARCHAR(160) NOT NULL,
    link_scope VARCHAR(36) NOT NULL,
    visitor_id UUID NOT NULL,
    PRIMARY KEY (slug, link_scope, visitor_id)
);

CREATE TABLE IF NOT EXISTS editorial_notices (
    id UUID PRIMARY KEY,
    type VARCHAR(80) NOT NULL,
    title VARCHAR(160) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    reference_id UUID NOT NULL,
    slug VARCHAR(160) NOT NULL,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL,
    recipient_id UUID,
    sent_at TIMESTAMP WITH TIME ZONE
);

ALTER TABLE editorial_notices ADD COLUMN IF NOT EXISTS recipient_id UUID;
CREATE INDEX IF NOT EXISTS editorial_notices_pending ON editorial_notices(sent_at, occurred_at);
