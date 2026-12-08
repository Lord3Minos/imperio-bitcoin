package br.com.imperiobitcoin.compartilhamento;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class ShareService {
    private final JdbcTemplate db;
    private final NamedParameterJdbcTemplate queries;

    public ShareService(JdbcTemplate db) {
        this.db = db;
        this.queries = new NamedParameterJdbcTemplate(db);
    }

    @Transactional
    public Share create(UUID owner, String slug, UUID author, UUID parent) {
        if (parent != null && !find(parent).slug().equals(slug)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O link pai pertence a outra notícia");
        }
        UUID root = canonicalRoot(slug, author);
        if (author.equals(owner) && (parent == null || root.equals(parent))) {
            return sharesWithViews(owner, root).get(0);
        }

        UUID parentId = parent == null ? root : parent;
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO shares (id, post_slug, owner_id, parent_id) VALUES (?, ?, ?, ?)",
                id, slug, owner, parentId);
        return new Share(id, slug, parentId, 0, 0);
    }

    public List<Share> ownedBy(UUID owner) {
        return sharesWithViews(owner, null);
    }

    List<PostViews> postViews(List<String> slugs) {
        if (slugs.isEmpty()) return List.of();
        return queries.query("""
                SELECT s.post_slug, COUNT(*) AS total_views,
                       ARRAY_AGG(CAST(v.visitor_id AS VARCHAR)) FILTER (WHERE s.root_slug IS NOT NULL) AS root_visitors
                FROM shares s JOIN share_views v ON v.share_id = s.id
                WHERE s.post_slug IN (:slugs)
                GROUP BY s.post_slug
                """, Map.of("slugs", slugs), (rs, row) -> {
            Set<UUID> rootVisitors = new HashSet<>();
            var visitors = rs.getArray("root_visitors");
            if (visitors != null) {
                for (Object visitor : (Object[]) visitors.getArray()) {
                    rootVisitors.add(UUID.fromString(visitor.toString()));
                }
                visitors.free();
            }
            return new PostViews(rs.getString("post_slug"), rs.getLong("total_views"), rootVisitors);
        });
    }

    private List<Share> sharesWithViews(UUID owner, UUID shareId) {
        return db.query("""
                WITH RECURSIVE branch (link_id, share_id) AS (
                    SELECT id, id FROM shares WHERE owner_id = ? AND id = COALESCE(?, id)
                    UNION ALL
                    SELECT branch.link_id, child.id FROM branch
                    JOIN shares child ON child.parent_id = branch.share_id
                )
                SELECT s.id, s.post_slug, s.parent_id,
                       COUNT(CASE WHEN branch.share_id = s.id THEN v.visitor_id END) AS views,
                       COUNT(v.visitor_id) AS total_views
                FROM branch JOIN shares s ON s.id = branch.link_id
                LEFT JOIN share_views v ON v.share_id = branch.share_id
                GROUP BY s.id, s.post_slug, s.parent_id, s.created_at
                ORDER BY s.created_at DESC, s.id
                """, (rs, row) -> new Share(rs.getObject("id", UUID.class), rs.getString("post_slug"),
                rs.getObject("parent_id", UUID.class), rs.getLong("views"), rs.getLong("total_views")), owner, shareId);
    }

    List<String> legacyPostSlugs() {
        return db.queryForList("""
                SELECT DISTINCT post_slug FROM shares WHERE parent_id IS NULL AND root_slug IS NULL ORDER BY post_slug
                """, String.class);
    }

    @Transactional
    public void attachLegacyRoots(UUID author, List<String> slugs) {
        for (String slug : slugs) {
            canonicalRoot(slug, author);
        }
    }

    private UUID canonicalRoot(String slug, UUID author) {
        var roots = db.queryForList("SELECT id FROM shares WHERE root_slug = ?", UUID.class, slug);
        if (!roots.isEmpty()) {
            UUID root = roots.get(0);
            db.update("UPDATE shares SET owner_id = ? WHERE id = ? AND owner_id <> ?", author, root, author);
            return root;
        }

        UUID root = UUID.randomUUID();
        try {
            db.update("INSERT INTO shares (id, post_slug, owner_id, root_slug) VALUES (?, ?, ?, ?)",
                    root, slug, author, slug);
        } catch (DuplicateKeyException ex) {
            return db.queryForObject("SELECT id FROM shares WHERE root_slug = ?", UUID.class, slug);
        }
        db.update("""
                UPDATE shares SET parent_id = ? WHERE post_slug = ? AND parent_id IS NULL AND root_slug IS NULL
                """, root, slug);
        return root;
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
    record PostViews(String slug, long totalViews, Set<UUID> rootVisitors) {}
    public record Share(UUID id, String slug, UUID parentId, long views, long totalViews) {}
    public record ViewEvent(UUID id, UUID recipientId, UUID shareId, String slug, OffsetDateTime occurredAt) {}
}
