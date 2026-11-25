package br.com.imperiobitcoin.compartilhamento;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ShareService {
    private final JdbcTemplate db;

    public ShareService(JdbcTemplate db) {
        this.db = db;
    }

    public Share create(UUID owner, String slug, UUID parent) {
        if (parent != null && !find(parent).slug().equals(slug)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O link pai pertence a outra notícia");
        }
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO shares (id, post_slug, owner_id, parent_id) VALUES (?, ?, ?, ?)",
                id, slug, owner, parent);
        return new Share(id, slug, parent, 0);
    }

    public List<Share> ownedBy(UUID owner) {
        return db.query("""
                SELECT s.id, s.post_slug, s.parent_id,
                       (SELECT COUNT(*) FROM share_views v WHERE v.share_id = s.id) AS views
                FROM shares s WHERE s.owner_id = ? ORDER BY s.created_at DESC, s.id
                """, (rs, row) -> new Share(rs.getObject("id", UUID.class), rs.getString("post_slug"),
                rs.getObject("parent_id", UUID.class), rs.getLong("views")), owner);
    }

    @Transactional
    public boolean recordView(UUID shareId, String slug, UUID visitor) {
        ShareOwner share = find(shareId);
        if (!share.slug().equals(slug)) {
            throw notFound();
        }
        try {
            db.update("INSERT INTO share_views (share_id, visitor_id) VALUES (?, ?)", shareId, visitor);
        } catch (DuplicateKeyException ex) {
            return false;
        }
        db.update("""
                INSERT INTO notification_outbox (id, recipient_id, share_id, post_slug)
                VALUES (?, ?, ?, ?)
                """, UUID.randomUUID(), share.owner(), shareId, slug);
        return true;
    }

    List<ViewEvent> pendingEvents() {
        return db.query("""
                SELECT id, recipient_id, share_id, post_slug, created_at FROM notification_outbox
                WHERE sent_at IS NULL ORDER BY created_at, id FETCH FIRST 30 ROWS ONLY
                """, (rs, row) -> new ViewEvent(rs.getObject("id", UUID.class),
                rs.getObject("recipient_id", UUID.class), rs.getObject("share_id", UUID.class),
                rs.getString("post_slug"), rs.getObject("created_at", OffsetDateTime.class)));
    }

    void markSent(UUID id) {
        db.update("UPDATE notification_outbox SET sent_at = CURRENT_TIMESTAMP WHERE id = ?", id);
    }

    private ShareOwner find(UUID id) {
        var shares = db.query("SELECT post_slug, owner_id FROM shares WHERE id = ?",
                (rs, row) -> new ShareOwner(rs.getString("post_slug"), rs.getObject("owner_id", UUID.class)), id);
        if (shares.isEmpty()) {
            throw notFound();
        }
        return shares.get(0);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Compartilhamento não encontrado");
    }

    private record ShareOwner(String slug, UUID owner) {}
    public record Share(UUID id, String slug, UUID parentId, long views) {}
    public record ViewEvent(UUID id, UUID recipientId, UUID shareId, String slug, OffsetDateTime occurredAt) {}
}
