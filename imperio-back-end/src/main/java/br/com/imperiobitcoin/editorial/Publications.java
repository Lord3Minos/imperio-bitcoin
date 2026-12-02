package br.com.imperiobitcoin.editorial;

import static br.com.imperiobitcoin.editorial.EditorialData.*;
import static org.springframework.http.HttpStatus.*;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

@Service
@Transactional
class Publications {
    private final EditorialData data;
    private final Institution institution;
    Publications(EditorialData data, Institution institution) {
        this.data = data;
        this.institution = institution;
    }

    ObjectNode view(ObjectNode row, boolean privateView) {
        ObjectNode post = (ObjectNode) data.json.readTree(row.path("metadata").asString());
        for (var pair :
            Map.of("id", "id", "slug", "slug", "authorId", "author_id", "category", "category", "area", "area",
                   "createdAt", "created_at", "updatedAt", "updated_at", "state", "status", "version", "version")
                .entrySet())
            post.set(pair.getKey(), row.get(pair.getValue()));
        if (!post.has("publishedAt"))
            post.set("publishedAt", row.get("published_at"));
        if (row.path("missing").asBoolean())
            post.put("_missing", true);
        if (privateView || !post.has("contentHtml"))
            post.put("markdown", row.path("markdown").asString(""));
        if (!post.has("contentHtml"))
            post.put("contentHtml", "<pre>" + HtmlUtils.htmlEscape(row.path("markdown").asString("")) + "</pre>");
        return post;
    }
    List<ObjectNode> publicPosts() {
        return data.rows("SELECT * FROM articles WHERE status='PUBLISHED' ORDER BY published_at DESC, id")
            .stream()
            .map(a -> view(a, false))
            .toList();
    }
    ObjectNode bySlug(String slug) {
        return view(data.one("SELECT * FROM articles WHERE slug=? AND status='PUBLISHED'", slug), false);
    }
    List<ObjectNode> authors() {
        return data
            .rows("SELECT * FROM author_profiles WHERE admitted=TRUE OR id IN('arthur','imperivm') ORDER BY "
                  + "public_name")
            .stream()
            .map(row -> {
                ObjectNode p = (ObjectNode) data.json.readTree(row.path("details").asString());
                p.put("id", row.path("id").asString())
                    .put("slug", row.path("id").asString())
                    .put("name", row.path("public_name").asString())
                    .put("bio", row.path("biography").asString());
                if (!p.has("role"))
                    p.put("role", "Colunista");
                return p;
            })
            .toList();
    }
    List<String> publicTags() {
        return data.db.queryForList("""
                SELECT DISTINCT t.label FROM tags t JOIN article_tags a ON a.tag=t.id JOIN articles p ON p.id=a.article_id
                WHERE p.status='PUBLISHED' AND p.missing=FALSE ORDER BY t.label
                """, String.class);
    }
    List<String> setTags(String id, JsonNode values) {
        require(values.isArray() && values.size() <= 24, "Até 24 tags por artigo");
        data.db.update("DELETE FROM article_tags WHERE article_id=?", id);
        var names = new LinkedHashMap<String, String>();
        for (var node : values) {
            String name = node.asString("").strip(), key = Institution.key(name);
            require(!key.isBlank() && name.length() <= 80 && key.length() <= 100, "Tag inválida");
            if (names.containsKey(key))
                continue;
            data.db.update("""
                MERGE INTO tags t USING(VALUES(CAST(? AS VARCHAR))) v(id) ON t.id=v.id
                WHEN NOT MATCHED THEN INSERT(id,label) VALUES(v.id,?)
                """, key, name);
            names.put(key, data.db.queryForObject("SELECT label FROM tags WHERE id=?", String.class, key));
            data.db.update("INSERT INTO article_tags VALUES(?,?)", id, key);
        }
        return List.copyOf(names.values());
    }
    private ObjectNode editable(Institution.Member user, String id) {
        var row = data.one("SELECT * FROM articles WHERE id=? FOR UPDATE", id);
        String author = row.path("author_id").asString();
        if (!author.equals(user.authorId()) && !(user.rank().equals("IMPERATOR") && author.equals("imperivm")))
            throw new ResponseStatusException(FORBIDDEN, "Artigo de outro autor");
        return row;
    }
    Object mine(SessionAuthority.Identity who) {
        var user = institution.member(who);
        user.writer();
        var rows = data.rows("SELECT * FROM articles WHERE author_id=? OR author_id=? ORDER BY updated_at DESC",
            user.authorId(), user.rank().equals("IMPERATOR") ? "imperivm" : user.authorId());
        return rows.stream().map(r -> view(r, true)).toList();
    }
    Object get(SessionAuthority.Identity who, String id) {
        var user = institution.member(who);
        user.writer();
        return view(editable(user, id), true);
    }
    ObjectNode save(SessionAuthority.Identity who, String existing, JsonNode body) {
        var user = institution.member(who);
        user.writer();
        String title = field(body, "title", 180, true), excerpt = field(body, "excerpt", 1000, false),
               md = body.path("markdown").asString(""), cat = field(body, "category", 24, true),
               area = field(body, "area", 32, true), author = field(body, "authorId", 100, false),
               cover = field(body, "coverImage", 500, false);
        require(md.length() <= 250000, "Texto excede o limite editorial");
        if (author.isEmpty())
            author = user.authorId();
        if (!author.equals(user.authorId()) && !(user.rank().equals("IMPERATOR") && author.equals("imperivm")))
            throw new ResponseStatusException(FORBIDDEN, "Identidade editorial sem autorização");
        if (!user.areas().contains(area))
            throw new ResponseStatusException(FORBIDDEN, "Área sem autorização");
        require(
            data.db.queryForList("SELECT id FROM categories", String.class).contains(cat), "Categoria inválida");
        require(cover.isEmpty()
                || EditorialMedia.isReference(cover)
                || cover.matches("/assets/img/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\\.(?:png|jpe?g|webp|avif)"),
            "Capa deve ser uma imagem do portal ou do Tabularium");
        String id = existing == null ? UUID.randomUUID().toString() : existing;
        var meta = data.json.createObjectNode()
                       .put("title", title)
                       .put("excerpt", excerpt)
                       .put("coverImage", cover)
                       .put("type", "article")
                       .put("views7d", 0)
                       .put("readingMinutes", Math.max(1, (md.strip().split("\\s+").length + 199) / 200));
        if (existing == null) {
            String base = Institution.key(title).replace(' ', '-');
            if (base.isEmpty())
                base = "artigo";
            String slug = base.substring(0, Math.min(115, base.length())).replaceAll("-+$", "") + "-" + id;
            data.db.update("""
                INSERT INTO articles(id,slug,author_id,operator_id,category,area,status,metadata,markdown)
                VALUES(?,?,?,?,?,?,'DRAFT',?,?)
                """, id, slug, author, user.id(), cat, area, meta.toString(), md);
        } else {
            var row = editable(user, id);
            conflict(row.path("status").asString().equals("DRAFT"), "Somente rascunhos podem ser editados");
            conflict(row.path("version").asInt() == body.path("version").asInt(-1),
                "O rascunho foi atualizado. Reabra a versão atual.");
            data.db.update("UPDATE articles SET "
                           + "author_id=?,operator_id=?,category=?,area=?,markdown=?,version=version+1,updated_at="
                           + "CURRENT_TIMESTAMP WHERE id=?",
                author, user.id(), cat, area, md, id);
        }
        EditorialMedia.bind(data.db, id, user.id(), cover, md);
        meta.set("tags", data.json.valueToTree(setTags(id, body.path("tags"))));
        data.db.update("UPDATE articles SET metadata=? WHERE id=?", meta.toString(), id);
        return revision(id, user.id());
    }
    private ObjectNode revision(String id, UUID actor) {
        ObjectNode post = view(data.one("SELECT * FROM articles WHERE id=?", id), true);
        data.db.update("INSERT INTO article_revisions(article_id,version,operator_id,snapshot) VALUES(?,?,?,?)",
            id, post.path("version").asInt(), actor, post.toString());
        return post;
    }
    ObjectNode transition(SessionAuthority.Identity who, String id, boolean publish) {
        var m = institution.member(who);
        m.writer();
        var row = editable(m, id);
        conflict(
            row.path("status").asString().equals(publish ? "DRAFT" : "PUBLISHED"), "Transição de estado inválida");
        if (publish) {
            if (!m.areas().contains(row.path("area").asString()))
                throw new ResponseStatusException(FORBIDDEN, "Área sem autorização");
            require(!row.path("markdown").asString("").isBlank()
                    && !data.json.readTree(row.path("metadata").asString()).path("excerpt").asString("").isBlank(),
                "Informe resumo e corpo antes de publicar");
        }
        data.db.update("UPDATE articles SET "
                       + "status=?,published_at=COALESCE(published_at,CURRENT_TIMESTAMP),updated_at=CURRENT_"
                       + "TIMESTAMP,operator_id=?,version=version+1 WHERE id=?",
            publish ? "PUBLISHED" : "ARCHIVED", m.id(), id);
        String action = publish ? "ARTICLE_PUBLISHED" : "ARTICLE_ARCHIVED";
        institution.audit(m.id(), action, id);
        if (publish)
            data.event(action, m.id(), row.path("slug").asString());
        data.db.update("UPDATE export_queue SET dirty=TRUE WHERE singleton=1");
        return revision(id, m.id());
    }
}
