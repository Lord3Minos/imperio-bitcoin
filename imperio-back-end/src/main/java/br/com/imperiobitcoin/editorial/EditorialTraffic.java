package br.com.imperiobitcoin.editorial;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
class EditorialTraffic {
    private final JdbcTemplate db;
    private final NamedParameterJdbcTemplate queries;
    private final EditorialCatalog catalog;
    private final EditorialNotices notices;
    private final EditorialClients clients;

    EditorialTraffic(JdbcTemplate db, EditorialCatalog catalog, EditorialNotices notices, EditorialClients clients) {
        this.db = db;
        this.queries = new NamedParameterJdbcTemplate(db);
        this.catalog = catalog;
        this.notices = notices;
        this.clients = clients;
    }

    @Transactional
    public void shared(UUID owner, Share share) {
        remember(owner, share, now());
        notices.enqueue(new EditorialNotices.Activity(share.id(), "POST_SHARED", "Notícia compartilhada",
                "Um link rastreável foi criado para a notícia.", share.id(), share.slug(), now(), null));
    }

    @Transactional
    public void rememberShares(UUID owner, List<Share> shares) {
        for (Share share : shares) remember(owner, share, null);
    }

    private void remember(UUID owner, Share share, OffsetDateTime sharedAt) {
        try {
            db.update("""
                    INSERT INTO editorial_links (id, owner_id, slug, parent_id, shared_at) VALUES (?, ?, ?, ?, ?)
                    """, share.id(), owner, share.slug(), share.parentId(), sharedAt);
        } catch (DuplicateKeyException ex) {
            db.update("UPDATE editorial_links SET owner_id = ?, slug = ?, parent_id = ? WHERE id = ?",
                    owner, share.slug(), share.parentId(), share.id());
        }
    }

    Link link(UUID id) {
        return db.query("SELECT * FROM editorial_links WHERE id = ?",
                EditorialTraffic::linkRow, id).stream().findFirst().orElse(null);
    }

    List<Link> links(UUID owner) {
        return db.query("SELECT * FROM editorial_links WHERE owner_id = ? ORDER BY slug, id",
                EditorialTraffic::linkRow, owner);
    }

    List<Link> links() {
        return db.query("SELECT * FROM editorial_links ORDER BY slug, id", EditorialTraffic::linkRow);
    }

    private static Link linkRow(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        return new Link(rs.getObject("id", UUID.class), rs.getObject("owner_id", UUID.class), rs.getString("slug"),
                rs.getObject("parent_id", UUID.class), rs.getObject("shared_at", OffsetDateTime.class));
    }

    Map<String, Long> views(List<String> slugs) {
        if (slugs.isEmpty()) return Map.of();
        Map<String, Object> params = Map.of("slugs", slugs);
        Map<String, Long> totals = new HashMap<>();
        List<EditorialClients.PostViews> tracked;
        try {
            tracked = clients.postViews(slugs);
        } catch (RestClientException ex) {
            queries.query("""
                    SELECT slug, COUNT(*) AS total FROM editorial_views WHERE slug IN (:slugs) GROUP BY slug
                    """, params, rs -> {
                totals.put(rs.getString("slug"), rs.getLong("total"));
            });
            return totals;
        }

        var bySlug = new HashMap<String, EditorialClients.PostViews>();
        for (var post : tracked) {
            bySlug.put(post.slug(), post);
            totals.put(post.slug(), post.totalViews());
        }
        queries.query("""
                SELECT slug, visitor_id FROM editorial_views WHERE slug IN (:slugs) AND link_scope = 'direct'
                """, params, rs -> {
            String slug = rs.getString("slug");
            var post = bySlug.get(slug);
            // A abertura direta e a abertura do link raiz contam uma vez para o mesmo visitante.
            if (post == null || !post.rootVisitors().contains(rs.getObject("visitor_id", UUID.class))) {
                totals.merge(slug, 1L, Long::sum);
            }
        });
        return totals;
    }

    @Transactional
    public void direct(JsonNode post, UUID visitor) {
        String slug = post.path("slug").asString();
        UUID author = author(post);
        if (record(slug, "direct", visitor) && author != null) alert(author, author, slug);
    }

    @Transactional
    public void tracked(UUID shareId, String slug, UUID visitor, boolean counted) {
        JsonNode post;
        try {
            post = catalog.find(slug);
        } catch (ResponseStatusException ex) {
            if (ex.getStatusCode().value() == 404) return;
            throw ex;
        }
        UUID author = author(post);
        Link share = link(shareId);
        boolean authorLink = share != null && share.ownerId().equals(author);
        String scope = authorLink && share.parentId() == null ? "direct" : shareId.toString();
        if (record(slug, scope, visitor) && counted && author != null && share != null && !authorLink) {
            alert(author, shareId, slug);
        }
    }

    private boolean record(String slug, String scope, UUID visitor) {
        try {
            db.update("INSERT INTO editorial_views (slug, link_scope, visitor_id) VALUES (?, ?, ?)", slug, scope, visitor);
            return true;
        } catch (DuplicateKeyException ex) {
            return false;
        }
    }

    private void alert(UUID author, UUID reference, String slug) {
        notices.enqueue(new EditorialNotices.Activity(UUID.randomUUID(), "ARTICLE_VIEWED", "Nova visualização",
                "Sua notícia recebeu uma nova visualização.", reference, slug, now(), author));
    }

    static UUID author(JsonNode post) {
        String id = post.path("authorAccountId").asString("");
        return id.isBlank() ? null : UUID.fromString(id);
    }

    private static OffsetDateTime now() {
        return OffsetDateTime.now(ZoneOffset.UTC);
    }

    record Share(UUID id, String slug, UUID parentId) {}
    record Link(UUID id, UUID ownerId, String slug, UUID parentId, OffsetDateTime sharedAt) {}
}
