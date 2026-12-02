package br.com.imperiobitcoin.editorial;

import java.nio.file.*;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

@Component
@Order(2)
class HistoricalArticles implements ApplicationRunner {
    private final EditorialData data;
    private final Publications publications;
    private final Path catalog;
    HistoricalArticles(EditorialData data, Publications publications, @Value("${imperio.catalog}") String catalog) {
        this.data = data;
        this.publications = publications;
        this.catalog = EditorialPaths.resolve(catalog);
    }
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (data.db.queryForObject(
                "SELECT COUNT(*) FROM historical_imports WHERE name=?", Integer.class, "HistoricalArticles")
            > 0)
            return;
        var compiled = new HashMap<String, JsonNode>();
        for (var p : data.json.readTree(Files.readString(catalog)).path("posts"))
            compiled.put(p.path("id").asString(), p);
        for (var raw : data.json.readTree(Files.readString(catalog.resolveSibling("posts.json"))).path("posts")) {
            String id = raw.path("id").asString(), slug = raw.path("slug").asString();
            if (data.db.queryForObject("SELECT COUNT(*) FROM articles WHERE id=?", Integer.class, id) > 0)
                continue;
            if (!slug.matches("[a-z0-9]+(?:-[a-z0-9]+)*"))
                throw new IllegalStateException("Slug histórico inválido");
            var file = catalog.resolveSibling("posts").resolve(slug + ".md");
            boolean missing = !Files.isRegularFile(file);
            ObjectNode metadata = (ObjectNode) raw.deepCopy();
            JsonNode html = compiled.get(id);
            if (!missing && html == null)
                throw new IllegalStateException("Recompile o catálogo histórico");
            metadata.put("contentHtml", missing ? "" : html.path("contentHtml").asString());
            var date = OffsetDateTime.parse(raw.path("publishedAt").asString());
            String markdown = missing ? "" : Files.readString(file);
            data.db.update("""
                INSERT INTO articles(id,slug,author_id,category,status,created_at,updated_at,published_at,missing,metadata,markdown)
                VALUES(?,?,?,?,'PUBLISHED',?,?,?,?,?,?)
                """, id, slug, raw.path("authorId").asString(), raw.path("category").asString(), date,
                date, date, missing, metadata.toString(), markdown);
            publications.setTags(id, raw.path("tags"));
            data.db.update("INSERT INTO article_revisions(article_id,version,snapshot) VALUES(?,1,?)", id,
                publications.view(data.one("SELECT * FROM articles WHERE id=?", id), true).toString());
            data.db.update("UPDATE export_queue SET dirty=TRUE WHERE singleton=1");
        }
        data.db.update("INSERT INTO historical_imports VALUES(?)", "HistoricalArticles");
    }
}
