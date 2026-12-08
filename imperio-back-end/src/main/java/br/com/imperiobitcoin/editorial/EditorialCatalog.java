package br.com.imperiobitcoin.editorial;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
class EditorialCatalog {
    private static final String ARTICLES = """
            SELECT a.*, (SELECT COUNT(*) FROM article_images i WHERE i.article_id = a.id) AS image_count
            FROM articles a
            """;
    private final Path catalog;
    private final JsonMapper json;
    private final JdbcTemplate db;
    private final EditorialNotices notices;
    private final Map<String, UUID> legacyAuthors;

    EditorialCatalog(@Value("${imperio.catalog}") String catalog, JsonMapper json, JdbcTemplate db,
                     EditorialNotices notices, @Value("${imperio.author-accounts}") String authorAccounts) {
        Path catalogPath = catalog.startsWith("file:") ? Path.of(URI.create(catalog)) : Path.of(catalog);
        this.catalog = catalogPath.toAbsolutePath().normalize();
        this.json = json;
        this.db = db;
        this.notices = notices;
        legacyAuthors = new HashMap<>();
        if (!authorAccounts.isBlank()) {
            for (String entry : authorAccounts.split(",")) {
                String[] pair = entry.split("=", 2);
                if (pair.length != 2 || pair[0].isBlank()) {
                    throw new IllegalArgumentException("Configure IMPERIO_AUTHOR_ACCOUNTS no formato authorId=UUID");
                }
                legacyAuthors.put(pair[0].strip(), UUID.fromString(pair[1].strip()));
            }
        }
    }

    ObjectNode list() {
        var response = json.createObjectNode();
        var posts = response.putArray("posts");
        db.query(ARTICLES + " ORDER BY published_at DESC, id", this::articleJson).forEach(posts::add);
        legacyPosts().forEach(posts::add);
        return response;
    }

    JsonNode find(String slug) {
        var article = db.query(ARTICLES + " WHERE slug = ?", this::articleJson, slug).stream().findFirst();
        if (article.isPresent()) return article.get();
        for (JsonNode post : legacyPosts()) {
            if (slug.equals(post.path("slug").asString())) return post;
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Postagem não encontrada");
    }

    @Transactional
    public JsonNode publish(EditorialClients.Identity author, Draft draft, List<MultipartFile> photos) {
        String title = text(draft.title(), 160, "Título");
        String body = optionalText(draft.body(), 30_000, "Descrição");
        String excerpt = optionalText(draft.excerpt(), 300, "Resumo");
        if (body.isBlank() && photos.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escreva uma descrição ou adicione uma foto.");
        }
        if (photos.size() > 4) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Envie até quatro fotos por notícia.");
        }
        if (excerpt.isBlank()) excerpt = summarize(body);
        var images = photos.stream().map(photo -> EditorialImages.read(photo, 2000, false)).toList();
        UUID id = UUID.randomUUID();
        String prefix = Normalizer.normalize(title, Normalizer.Form.NFD).replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-");
        prefix = prefix.substring(0, Math.min(prefix.length(), 85)).replaceAll("^-|-$", "");
        String slug = prefix.isBlank() ? id.toString() : prefix + "-" + id;
        var at = OffsetDateTime.now(ZoneOffset.UTC);
        db.update("""
                INSERT INTO articles (id, slug, author_id, author_username, title, excerpt, body, published_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, id, slug, author.id(), author.username(), title, excerpt, body, at);
        for (int index = 0; index < images.size(); index++) {
            var image = images.get(index);
            db.update("""
                    INSERT INTO article_images (article_id, image_number, content_type, content) VALUES (?, ?, ?, ?)
                    """, id, index + 1, image.contentType(), image.content());
        }
        notices.enqueue(new EditorialNotices.Activity(id, "ARTICLE_PUBLISHED", "Nova notícia publicada",
                "@" + author.username() + " publicou “" + title + "”.", id, slug, at, null));
        return find(slug);
    }

    EditorialImages.Image image(String slug, int number) {
        return db.query("""
                SELECT i.content, i.content_type FROM article_images i JOIN articles a ON a.id = i.article_id
                WHERE a.slug = ? AND i.image_number = ?
                """, (rs, row) -> new EditorialImages.Image(rs.getBytes("content"), rs.getString("content_type")),
                slug, number).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Foto não encontrada"));
    }

    private JsonNode legacyPosts() {
        try (var input = Files.newInputStream(catalog)) {
            JsonNode data = json.readTree(input);
            if (data == null || !data.path("posts").isArray()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Catálogo editorial inválido");
            }
            JsonNode posts = data.path("posts");
            for (JsonNode post : posts) {
                UUID account = legacyAuthors.get(post.path("authorId").asString(""));
                if (account != null && post instanceof ObjectNode object) {
                    object.put("authorAccountId", account.toString());
                }
            }
            return posts;
        } catch (NoSuchFileException ex) {
            return json.createArrayNode();
        } catch (IOException | tools.jackson.core.JacksonException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Catálogo editorial indisponível", ex);
        }
    }

    private ObjectNode articleJson(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        String body = rs.getString("body");
        String html = body.isBlank() ? "" : Arrays.stream(body.split("\\R\\s*\\R"))
                .map(paragraph -> "<p>" + HtmlUtils.htmlEscape(paragraph).replaceAll("\\R", "<br>") + "</p>")
                .collect(Collectors.joining());
        String author = rs.getString("author_id");
        var post = json.createObjectNode();
        post.put("id", rs.getString("id"));
        String slug = rs.getString("slug");
        post.put("slug", slug);
        post.put("title", rs.getString("title"));
        post.put("excerpt", rs.getString("excerpt"));
        post.put("authorId", author);
        post.put("authorAccountId", author);
        post.put("author", rs.getString("author_username"));
        post.put("category", "noticias");
        post.put("type", "article");
        post.put("publishedAt", rs.getObject("published_at", OffsetDateTime.class).toString());
        post.put("contentHtml", html);
        post.put("description", body);
        post.put("readingMinutes", Math.max(1, (body.split("\\s+").length + 199) / 200));
        post.putArray("tags");
        var images = post.putArray("images");
        for (int number = 1; number <= rs.getInt("image_count"); number++) {
            images.add("/api/posts/" + slug + "/fotos/" + number);
        }
        return post;
    }

    private static String text(String value, int limit, String field) {
        if (value == null || value.isBlank() || value.strip().length() > limit) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " precisa ter até " + limit + " caracteres");
        }
        return value.strip();
    }

    private static String optionalText(String value, int limit, String field) {
        return value == null || value.isBlank() ? "" : text(value, limit, field);
    }

    private static String summarize(String body) {
        if (body.length() <= 300) return body;
        int end = Character.isHighSurrogate(body.charAt(298)) ? 298 : 299;
        return body.substring(0, end) + "…";
    }

    record Draft(String title, String excerpt, String body) {}
}
