package br.com.imperiobitcoin.editorial;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/editorial/media")
public class MediaController {

    private static final int MAX_UPLOAD = 2 * 1024 * 1024;
    private static final int MAX_STORED = 4 * 1024 * 1024;
    private static final long QUOTA = 100L * 1024 * 1024;

    private final JdbcTemplate db;
    private final SessionAuthority sessions;
    private final Institution institution;
    private final JsonMapper json;

    public MediaController(
        JdbcTemplate db,
        SessionAuthority sessions,
        Institution institution,
        JsonMapper json
    ) {
        this.db = db;
        this.sessions = sessions;
        this.institution = institution;
        this.json = json;
    }

    private Institution.Member writer(String authorization) {
        var member = institution.member(
            sessions.verify(authorization)
        );

        member.writer();
        return member;
    }

    private record Image(String type, byte[] bytes) {}

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Map<String, Object> upload(
        @RequestHeader(
            value = "Authorization", required = false
        ) String authorization,
        @RequestParam("file") MultipartFile file
    ) {
        var member = writer(authorization);

        Image image = decode(file);

        // writer() acquires the credential row lock held until this transaction commits.
        Long used = db.queryForObject(
            """
            SELECT COALESCE(SUM(size_bytes),0)
            FROM editorial_media WHERE owner_id=?
            """,
            Long.class, member.id()
        );

        if (used + image.bytes().length > QUOTA) {
            throw new ResponseStatusException(
                CONFLICT, "Limite do acervo atingido."
            );
        }

        UUID id = UUID.randomUUID();

        String name = file.getOriginalFilename();

        if (name == null || name.isBlank()) {
            name = "imagem";
        }

        name = name.replaceAll("[\\p{Cntrl}/\\\\]", "_");

        if (name.length() > 255) {
            name = name.substring(0, 255);
        }

        db.update(
            """
            INSERT INTO editorial_media
            (id,owner_id,filename,content_type,content,size_bytes)
            VALUES(?,?,?,?,?,?)
            """,
            id, member.id(), name, image.type(),
            image.bytes(), image.bytes().length
        );

        return Map.of(
            "id", id,
            "filename", name,
            "url", EditorialMedia.PREFIX + id,
            "size", image.bytes().length
        );
    }

    @GetMapping("/mine")
    @Transactional
    public Object mine(
        @RequestHeader(
            value = "Authorization", required = false
        ) String authorization
    ) {
        var member = writer(authorization);

        return db.query(
            """
            SELECT m.id,m.filename,m.content_type,m.size_bytes,
                (SELECT COUNT(*) FROM article_media am WHERE am.media_id=m.id) AS uses
            FROM editorial_media m
            WHERE m.owner_id=?
            ORDER BY m.created_at DESC, m.id
            """,
            (rs, row) -> Map.of(
                "id", rs.getString("id"),
                "filename", rs.getString("filename"),
                "type", rs.getString("content_type"),
                "uses", rs.getInt("uses"),
                "size", rs.getLong("size_bytes"),
                "url", EditorialMedia.PREFIX + rs.getString("id")
            ),
            member.id()
        );
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public ResponseEntity<byte[]> published(
        @PathVariable UUID id
    ) {
        // Existing installations may have links recorded by the previous raw-text matcher.
        boolean visible = db.query("""
            SELECT a.metadata,a.markdown FROM article_media am
            JOIN articles a ON a.id=am.article_id
            WHERE am.media_id=? AND a.status='PUBLISHED' AND a.missing=FALSE
            """, (rs, row) -> EditorialMedia.references(
                json.readTree(rs.getString(1)).path("coverImage").asString(""), rs.getString(2)).contains(id), id)
            .contains(true);
        if (!visible)
            throw new ResponseStatusException(NOT_FOUND);
        return response(db.query("SELECT content_type,content FROM editorial_media WHERE id=?",
            (rs, row) -> new Image(rs.getString(1), rs.getBytes(2)), id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(NOT_FOUND)));
    }

    @GetMapping("/{id}/draft")
    @Transactional
    public ResponseEntity<byte[]> draft(
        @PathVariable UUID id,
        @RequestHeader(
            value = "Authorization", required = false
        ) String authorization
    ) {
        var member = writer(authorization);

        var images = db.query(
            """
            SELECT content_type,content
            FROM editorial_media
            WHERE id=? AND owner_id=?
            """,
            (rs, row) -> new Image(
                rs.getString(1), rs.getBytes(2)
            ),
            id, member.id()
        );

        return response(images.stream().findFirst()
            .orElseThrow(
                () -> new ResponseStatusException(NOT_FOUND)
            ));
    }

    private ResponseEntity<byte[]> response(Image image) {
        return ResponseEntity.ok()
            .contentType(
                MediaType.parseMediaType(image.type())
            )
            .cacheControl(CacheControl.noStore())
            .header("X-Content-Type-Options", "nosniff")
            .body(image.bytes());
    }

    private Image decode(MultipartFile file) {
        if (
            file.isEmpty() ||
            file.getSize() > MAX_UPLOAD
        ) {
            throw new ResponseStatusException(
                BAD_REQUEST, "Imagem deve ter ate 2 MiB."
            );
        }

        try (
            var stream = ImageIO.createImageInputStream(
                new ByteArrayInputStream(file.getBytes())
            )
        ) {
            if (stream == null) {
                throw new IllegalArgumentException();
            }

            var readers = ImageIO.getImageReaders(stream);

            if (!readers.hasNext()) {
                throw new IllegalArgumentException();
            }

            var reader = readers.next();

            try {
                reader.setInput(stream, true, true);

                String format = reader.getFormatName();

                boolean png = format.equalsIgnoreCase("png");
                boolean jpeg = format.equalsIgnoreCase("jpeg");

                if (!png && !jpeg) {
                    throw new IllegalArgumentException();
                }

                if (
                    reader.getWidth(0) > 2048 ||
                    reader.getHeight(0) > 2048
                ) {
                    throw new IllegalArgumentException();
                }

                var image = reader.read(0);
                var output = new ByteArrayOutputStream();

                if (!ImageIO.write(
                    image, png ? "png" : "jpeg", output
                )) {
                    throw new IllegalArgumentException();
                }

                if (output.size() > MAX_STORED) {
                    throw new IllegalArgumentException();
                }

                return new Image(
                    png ? "image/png" : "image/jpeg",
                    output.toByteArray()
                );

            } finally {
                reader.dispose();
            }

        } catch (Exception ex) {
            throw new ResponseStatusException(
                BAD_REQUEST,
                "Imagem invalida. Use JPEG ou PNG, "
                + "ate 2 MiB e 2048 x 2048 pixels."
            );
        }
    }
}
