CREATE TABLE IF NOT EXISTS categories(id VARCHAR(24) PRIMARY KEY, label VARCHAR(40) NOT NULL);
MERGE INTO categories KEY(id) VALUES ('noticias','Notícias'),('analises','Análises'),('debates','Debates'),('mercado','Mercado');
CREATE TABLE IF NOT EXISTS articles (
 id VARCHAR(64) PRIMARY KEY, slug VARCHAR(160) NOT NULL UNIQUE, author_id VARCHAR(100) NOT NULL REFERENCES author_profiles(id),
 operator_id UUID REFERENCES editorial_credentials(account_id), category VARCHAR(24) NOT NULL REFERENCES categories(id),
 area VARCHAR(32) REFERENCES competence_areas(id), status VARCHAR(12) NOT NULL CHECK(status IN('DRAFT','PUBLISHED','ARCHIVED')),
 created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL, updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
 published_at TIMESTAMP WITH TIME ZONE, version INT NOT NULL DEFAULT 1, missing BOOLEAN NOT NULL DEFAULT FALSE,
 metadata CLOB NOT NULL, markdown CLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS articles_public ON articles(status,published_at);
CREATE INDEX IF NOT EXISTS articles_author ON articles(author_id,status);
CREATE TABLE IF NOT EXISTS article_revisions(
 article_id VARCHAR(64) REFERENCES articles(id), version INT, operator_id UUID, snapshot CLOB NOT NULL,
 created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL, PRIMARY KEY(article_id,version)
);
CREATE TABLE IF NOT EXISTS tags(id VARCHAR(100) PRIMARY KEY,label VARCHAR(80) NOT NULL);
CREATE TABLE IF NOT EXISTS article_tags(article_id VARCHAR(64) REFERENCES articles(id),tag VARCHAR(100) REFERENCES tags(id),PRIMARY KEY(article_id,tag));
CREATE TABLE IF NOT EXISTS export_queue(singleton INT PRIMARY KEY CHECK(singleton=1), dirty BOOLEAN NOT NULL);
INSERT INTO export_queue SELECT 1,TRUE WHERE NOT EXISTS(SELECT 1 FROM export_queue);


-- PERFECTIO III - Tabularium

CREATE TABLE IF NOT EXISTS editorial_media (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES editorial_credentials(account_id),
    filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(32) NOT NULL,
    content BINARY LARGE OBJECT NOT NULL,
    size_bytes BIGINT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE
        DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS article_media (
    article_id VARCHAR(160) NOT NULL REFERENCES articles(id),
    media_id UUID NOT NULL REFERENCES editorial_media(id),
    PRIMARY KEY(article_id, media_id)
);

CREATE INDEX IF NOT EXISTS media_owner
    ON editorial_media(owner_id);

CREATE INDEX IF NOT EXISTS media_article_reference
    ON article_media(media_id);

-- A revisão privada usa a versão pública como base e possui seu próprio contador.
CREATE TABLE IF NOT EXISTS article_working_revisions (
    article_id VARCHAR(64) PRIMARY KEY REFERENCES articles(id),
    base_version INT NOT NULL,
    review_version INT NOT NULL,
    operator_id UUID NOT NULL REFERENCES editorial_credentials(account_id),
    metadata CHARACTER LARGE OBJECT NOT NULL,
    markdown CHARACTER LARGE OBJECT NOT NULL
);
