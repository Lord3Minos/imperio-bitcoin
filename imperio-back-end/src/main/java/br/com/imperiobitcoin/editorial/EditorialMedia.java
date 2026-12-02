package br.com.imperiobitcoin.editorial;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.commonmark.ext.gfm.tables.TablesExtension;
import org.commonmark.node.AbstractVisitor;
import org.commonmark.node.Image;
import org.commonmark.parser.Parser;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

final class EditorialMedia {
    static final String PREFIX = "/api/editorial/media/";
    private static final Pattern REFERENCE = Pattern.compile(PREFIX
        + "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    private static final Parser MARKDOWN = Parser.builder()
        .extensions(Set.of(TablesExtension.create()))
        .build();

    private EditorialMedia() {}

    static boolean isReference(String value) {
        return REFERENCE.matcher(value).matches();
    }

    static Set<UUID> references(String cover, String markdown) {
        var ids = new LinkedHashSet<UUID>();
        if (isReference(cover))
            ids.add(UUID.fromString(cover.substring(PREFIX.length())));
        MARKDOWN.parse(markdown).accept(new AbstractVisitor() {
            @Override public void visit(Image image) {
                // Child nodes supply the alt text and are never rendered as images.
                String src = image.getDestination();
                if (isReference(src))
                    ids.add(UUID.fromString(src.substring(PREFIX.length())));
            }
        });
        return ids;
    }

    static Set<UUID> validate(JdbcTemplate db, UUID owner, String cover, String markdown) {
        var ids = references(cover, markdown);
        if (ids.size() > 50)
            throw new ResponseStatusException(BAD_REQUEST, "Limite de 50 imagens por artigo.");
        for (UUID id : ids) {
            if (!db.queryForObject("SELECT EXISTS(SELECT 1 FROM editorial_media WHERE id=? AND owner_id=?)",
                    Boolean.class, id, owner))
                throw new ResponseStatusException(FORBIDDEN, "Mídia inexistente ou pertencente a outro autor.");
        }
        return ids;
    }

    static void bind(JdbcTemplate db, String article, UUID owner, String cover, String markdown) {
        var ids = validate(db, owner, cover, markdown);
        db.update("DELETE FROM article_media WHERE article_id=?", article);
        for (UUID id : ids)
            db.update("INSERT INTO article_media(article_id,media_id) VALUES(?,?)", article, id);
    }
}
