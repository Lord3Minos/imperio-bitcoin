CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY,
    recipient_id UUID NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    title VARCHAR(160),
    message VARCHAR(1000),
    reference_id UUID,
    post_slug VARCHAR(160),
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE
);

-- A V1 registrava visualizações e guardava apenas a referência do compartilhamento.
ALTER TABLE notifications ALTER COLUMN IF EXISTS share_id RENAME TO reference_id;
ALTER TABLE notifications ALTER COLUMN reference_id DROP NOT NULL;
ALTER TABLE notifications ALTER COLUMN post_slug DROP NOT NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_type VARCHAR(80);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title VARCHAR(160);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS message VARCHAR(1000);
UPDATE notifications SET event_type = 'SHARE_VIEWED' WHERE event_type IS NULL;
ALTER TABLE notifications ALTER COLUMN event_type SET NOT NULL;

CREATE INDEX IF NOT EXISTS notifications_recipient ON notifications(recipient_id, occurred_at);
