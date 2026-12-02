package br.com.imperiobitcoin.editorial;

import java.util.LinkedHashSet;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

final class EditorialMedia {

    static final String PREFIX = "/api/editorial/media/";

    private static final String UUID_PATTERN =
        "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-"
        + "[0-9a-f]{4}-[0-9a-f]{12}";

    private static final Pattern REFERENCE =
        Pattern.compile(PREFIX + "(" + UUID_PATTERN + ")");

    private EditorialMedia() {}

    static boolean isReference(String value) {
        return REFERENCE.matcher(value).matches();
    }

    static void bind(
        JdbcTemplate db,
        String article,
        UUID owner,
        String cover,
        String markdown
    ) {
        var ids = new LinkedHashSet<UUID>();

        if (isReference(cover)) {
            ids.add(UUID.fromString(
                cover.substring(PREFIX.length())
            ));
        }

        var matcher = REFERENCE.matcher(markdown);

        while (matcher.find()) {
            ids.add(UUID.fromString(matcher.group(1)));

            if (ids.size() > 50) {
                throw new ResponseStatusException(
                    BAD_REQUEST,
                    "Limite de 50 imagens por artigo."
                );
            }
        }

        for (UUID id : ids) {
            Integer count = db.queryForObject(
                """
                SELECT COUNT(*) FROM editorial_media
                WHERE id=? AND owner_id=?
                """,
                Integer.class, id, owner
            );

            if (count == null || count != 1) {
                throw new ResponseStatusException(
                    FORBIDDEN,
                    "Midia inexistente ou pertencente a outro autor."
                );
            }
        }

        db.update(
            "DELETE FROM article_media WHERE article_id=?",
            article
        );

        for (UUID id : ids) {
            db.update(
                """
                INSERT INTO article_media(article_id,media_id)
                VALUES(?,?)
                """,
                article, id
            );
        }
    }
}
