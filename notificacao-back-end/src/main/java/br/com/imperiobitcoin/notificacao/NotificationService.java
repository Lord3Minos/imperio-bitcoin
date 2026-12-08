package br.com.imperiobitcoin.notificacao;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
class NotificationService {
    private final JdbcTemplate db;

    NotificationService(JdbcTemplate db) {
        this.db = db;
    }

    void receive(NotificationEvent event) {
        validate(event);
        try {
            db.update("""
                    INSERT INTO notifications (id, recipient_id, event_type, title, message, reference_id, post_slug, occurred_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, event.id(), event.recipientId(), event.type(), event.title(), event.message(),
                    event.referenceId(), event.slug(), event.occurredAt());
        } catch (DuplicateKeyException ex) {
            if (!alreadyReceived(event)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Identificador já associado a outro evento");
            }
        }
    }

    private static void validate(NotificationEvent event) {
        if (event.id() == null || event.recipientId() == null || event.occurredAt() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe id, recipientId e occurredAt");
        }
        requireText(event.type(), "type", 80);
        requireText(event.title(), "title", 160);
        requireText(event.message(), "message", 1000);
        if (event.slug() != null) {
            requireText(event.slug(), "slug", 160);
        }
    }

    private static void requireText(String value, String field, int maxLength) {
        if (value == null || value.isBlank() || value.length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "O campo " + field + " precisa ter texto de até " + maxLength + " caracteres");
        }
    }

    private boolean alreadyReceived(NotificationEvent event) {
        // Um aviso da V1 pode ser reenviado pelo emissor atualizado com os textos novos.
        return Boolean.TRUE.equals(db.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM notifications
                    WHERE id = ? AND recipient_id = ? AND event_type = ?
                      AND reference_id IS NOT DISTINCT FROM ?
                      AND post_slug IS NOT DISTINCT FROM ?
                      AND occurred_at = CAST(? AS TIMESTAMP WITH TIME ZONE)
                      AND ((title = ? AND message = ?) OR (title IS NULL AND message IS NULL))
                )
                """, Boolean.class, event.id(), event.recipientId(), event.type(), event.referenceId(), event.slug(),
                event.occurredAt(), event.title(), event.message()));
    }

    List<Notification> list(UUID recipient) {
        return db.query("""
                SELECT id, event_type, title, message, reference_id, post_slug, occurred_at, read_at FROM notifications
                WHERE recipient_id = ? ORDER BY occurred_at DESC, id FETCH FIRST 100 ROWS ONLY
                """, (rs, row) -> new Notification(rs.getObject("id", UUID.class), rs.getString("event_type"),
                rs.getString("title"), rs.getString("message"), rs.getObject("reference_id", UUID.class),
                rs.getString("post_slug"), rs.getObject("occurred_at", OffsetDateTime.class),
                rs.getObject("read_at", OffsetDateTime.class)), recipient);
    }

    void markRead(UUID recipient, UUID id) {
        int updated = db.update("""
                UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
                WHERE id = ? AND recipient_id = ?
                """, id, recipient);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notificação não encontrada");
        }
    }

    record NotificationEvent(UUID id, UUID recipientId, String type, String title, String message,
                             UUID referenceId, String slug, OffsetDateTime occurredAt) {}

    record Notification(UUID id, String type, String title, String message, UUID referenceId,
                        String slug, OffsetDateTime occurredAt, OffsetDateTime readAt) {}
}
