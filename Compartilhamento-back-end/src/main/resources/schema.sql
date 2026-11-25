CREATE TABLE IF NOT EXISTS shares (
    id UUID PRIMARY KEY,
    post_slug VARCHAR(160) NOT NULL,
    owner_id UUID NOT NULL,
    parent_id UUID REFERENCES shares(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS shares_owner ON shares(owner_id);

CREATE TABLE IF NOT EXISTS share_views (
    share_id UUID NOT NULL REFERENCES shares(id),
    visitor_id UUID NOT NULL,
    viewed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (share_id, visitor_id)
);

CREATE TABLE IF NOT EXISTS notification_outbox (
    id UUID PRIMARY KEY,
    recipient_id UUID NOT NULL,
    share_id UUID NOT NULL REFERENCES shares(id),
    post_slug VARCHAR(160) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS notification_pending ON notification_outbox(sent_at, created_at);
