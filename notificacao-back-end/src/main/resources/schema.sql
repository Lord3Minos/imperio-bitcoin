CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY,
    recipient_id UUID NOT NULL,
    share_id UUID NOT NULL,
    post_slug VARCHAR(160) NOT NULL,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS notifications_recipient ON notifications(recipient_id, occurred_at);

ALTER TABLE notifications ALTER COLUMN share_id DROP NOT NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_type VARCHAR(48) DEFAULT 'SHARE_VIEW' NOT NULL;
