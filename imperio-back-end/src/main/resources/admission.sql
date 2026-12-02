CREATE TABLE IF NOT EXISTS admission_notices (
 id UUID PRIMARY KEY, title VARCHAR(180) NOT NULL, description CLOB NOT NULL, open BOOLEAN NOT NULL,
 issuer UUID, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE IF NOT EXISTS admission_applications (
 id UUID PRIMARY KEY, account_id UUID NOT NULL REFERENCES editorial_credentials(account_id), notice_id UUID REFERENCES admission_notices(id),
 status VARCHAR(16) NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED','WITHDRAWN')),
 pending_id UUID GENERATED ALWAYS AS (CASE WHEN status='PENDING' THEN account_id ELSE NULL END),
 form CLOB NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
 UNIQUE(notice_id,pending_id)
);
CREATE INDEX IF NOT EXISTS applications_owner ON admission_applications(account_id,status);
CREATE TABLE IF NOT EXISTS editorial_invites (
 id UUID PRIMARY KEY, code_hash BINARY(32) UNIQUE NOT NULL, issuer UUID NOT NULL REFERENCES editorial_credentials(account_id),
 issued_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
 revoked BOOLEAN DEFAULT FALSE NOT NULL, remaining INT NOT NULL CHECK(remaining>=0), max_uses INT NOT NULL,
 rank_name VARCHAR(16) DEFAULT 'CENTURIO' CHECK(rank_name='CENTURIO'), areas VARCHAR(400) NOT NULL
);
CREATE TABLE IF NOT EXISTS invite_redemptions (
 invite_id UUID REFERENCES editorial_invites(id), account_id UUID REFERENCES editorial_credentials(account_id), form CLOB NOT NULL,
 PRIMARY KEY(invite_id,account_id)
);
CREATE TABLE IF NOT EXISTS editorial_outbox (
 id UUID PRIMARY KEY, event_type VARCHAR(48) NOT NULL, recipient UUID NOT NULL, subject VARCHAR(160) NOT NULL,
 occurred_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL, delivered BOOLEAN DEFAULT FALSE NOT NULL
);
CREATE INDEX IF NOT EXISTS editorial_delivery ON editorial_outbox(delivered,occurred_at);
ALTER TABLE author_profiles ADD COLUMN IF NOT EXISTS admitted BOOLEAN NOT NULL DEFAULT FALSE;
MERGE INTO competence_areas KEY(id) VALUES ('jornalismo','Notícias e jornalismo'),('bitcoin','Bitcoin e análise técnica'),('economia','Economia e macroeconomia'),('seguranca','Segurança e criptografia'),('tecnologia','Tecnologia e desenvolvimento'),('filosofia','Filosofia e teoria política'),('ensaios','Debates e ensaios'),('empreendedorismo','Mercado e empreendedorismo');
INSERT INTO admission_notices(id,title,description,open)
 SELECT '00000000-0000-4000-8000-000000000001','Edictum Admissionis','{"purpose":"Admissão de colunistas para a edição acadêmica.","criteria":"Conhecimento demonstrado, clareza e verificação de fontes.","modalities":"Examen ou convite institucional.","commitments":"Integridade, autoria, fontes, independência e declaração de conflitos.","areas":["jornalismo","bitcoin","economia","seguranca","tecnologia","filosofia","ensaios","empreendedorismo"]}',TRUE
 WHERE NOT EXISTS(SELECT 1 FROM admission_notices WHERE id='00000000-0000-4000-8000-000000000001');
