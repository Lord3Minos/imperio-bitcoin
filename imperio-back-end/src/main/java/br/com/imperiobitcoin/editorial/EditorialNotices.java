package br.com.imperiobitcoin.editorial;

import org.slf4j.LoggerFactory;
import org.slf4j.Logger;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
class EditorialNotices {
    private static final Logger LOG = LoggerFactory.getLogger(EditorialNotices.class);
    private final JdbcTemplate db;
    private final EditorialClients clients;
    private final EditorialAccounts accounts;

    EditorialNotices(JdbcTemplate db, EditorialClients clients, EditorialAccounts accounts) {
        this.db = db;
        this.clients = clients;
        this.accounts = accounts;
    }

    void enqueue(Activity event) {
        try {
            db.update("""
                    INSERT INTO editorial_notices (id, type, title, message, reference_id, slug, occurred_at, recipient_id)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, event.id(), event.type(), event.title(), event.message(), event.referenceId(), event.slug(),
                    event.occurredAt(), event.recipientId());
        } catch (DuplicateKeyException ignored) {
            // O mesmo link raiz pode ser retornado em pedidos repetidos de compartilhamento.
        }
    }

    @Scheduled(fixedDelay = 2_000)
    void sendPending() {
        var events = db.query("""
                SELECT id, type, title, message, reference_id, slug, occurred_at, recipient_id FROM editorial_notices
                WHERE sent_at IS NULL ORDER BY occurred_at, id FETCH FIRST 20 ROWS ONLY
                """, (rs, row) -> new Activity(rs.getObject("id", UUID.class), rs.getString("type"),
                rs.getString("title"), rs.getString("message"), rs.getObject("reference_id", UUID.class),
                rs.getString("slug"), rs.getObject("occurred_at", OffsetDateTime.class), rs.getObject("recipient_id", UUID.class)));
        if (events.isEmpty()) return;
        List<UUID> recipients = null;
        if (events.stream().anyMatch(event -> event.recipientId() == null)) {
            try {
                recipients = accounts.recipients();
            } catch (RestClientException ex) {
                LOG.debug("Avisos gerais aguardam a lista de contas do Cadastro.", ex);
            }
        }
        try {
            for (var event : events) {
                var targets = event.recipientId() == null ? recipients : List.of(event.recipientId());
                if (targets == null) continue;
                for (UUID recipient : targets) {
                    UUID id = UUID.nameUUIDFromBytes((event.id() + ":" + recipient).getBytes(StandardCharsets.UTF_8));
                    clients.notify(new EditorialClients.NotificationEvent(id, recipient, event.type(), event.title(),
                            event.message(), event.referenceId(), event.slug(), event.occurredAt()));
                }
                db.update("UPDATE editorial_notices SET sent_at = CURRENT_TIMESTAMP WHERE id = ?", event.id());
            }
        } catch (RestClientException ex) {
            LOG.debug("Avisos editoriais pendentes. A entrega será retomada.", ex);
        }
    }

    record Activity(UUID id, String type, String title, String message, UUID referenceId, String slug,
                    OffsetDateTime occurredAt, UUID recipientId) {}
}
