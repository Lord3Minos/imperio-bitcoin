package br.com.imperiobitcoin.editorial;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriUtils;

import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/editorial/authors")
public class ProfileController {

    private final JdbcTemplate db;
    private final JsonMapper json;
    private final SessionAuthority sessions;
    private final Institution institution;

    public ProfileController(
        JdbcTemplate db,
        JsonMapper json,
        SessionAuthority sessions,
        Institution institution
    ) {
        this.db = db;
        this.json = json;
        this.sessions = sessions;
        this.institution = institution;
    }

    public record ProfileInput(
        String name,
        String biography,
        String x,
        String telegram,
        String website,
        String avatarBase64
    ) {}

    private record Avatar(String type, byte[] content) {}

    @PutMapping("/{id}/profile")
    @Transactional
    public Map<String, Object> update(
        @PathVariable String id,
        @RequestHeader(
            value = "Authorization",
            required = false
        ) String authorization,
        @RequestBody ProfileInput input
    ) {
        var member = institution.member(
            sessions.verify(authorization)
        );

        member.writer();

        boolean ownProfile = id.equals(member.authorId());
        boolean institutional =
            id.equals("imperivm")
            && member.rank().equals("IMPERATOR");

        if (!ownProfile && !institutional) {
            throw new ResponseStatusException(
                FORBIDDEN,
                "Não possui autoridade sobre este perfil."
            );
        }

        var rows = db.queryForList(
            """
            SELECT details FROM author_profiles
            WHERE id=? AND account_id=?
            FOR UPDATE
            """,
            String.class,
            id,
            member.id()
        );

        if (rows.isEmpty()) {
            throw new ResponseStatusException(
                NOT_FOUND, "Perfil não encontrado."
            );
        }

        String name = clean(input.name(), 100);
        String bio = clean(input.biography(), 3000);
        String key = Institution.key(name);

        if (key.isBlank() || key.length() > 120) {
            throw new ResponseStatusException(
                BAD_REQUEST, "Nome público inválido."
            );
        }

        if (
            (key.equals("arthur sandes") && !id.equals("arthur"))
            ||
            (key.equals("imperivm bitcoin") && !id.equals("imperivm"))
            ||
            (key.equals("imperio bitcoin") && !id.equals("imperivm"))
        ) {
            throw new ResponseStatusException(
                CONFLICT, "Identidade editorial reservada."
            );
        }

        ObjectNode details =
            (ObjectNode) json.readTree(rows.get(0));

        ObjectNode links = details.putObject("links");

        links.put("x", publicUrl(input.x()));
        links.put("telegram", publicUrl(input.telegram()));
        links.put("site", publicUrl(input.website()));

        if (
            input.avatarBase64() != null
            && !input.avatarBase64().isBlank()
        ) {
            Avatar avatar = decodeAvatar(input.avatarBase64());

            db.update(
                """
                MERGE INTO author_avatars
                (author_id, content_type, content)
                KEY(author_id) VALUES (?, ?, ?)
                """,
                id, avatar.type(), avatar.content()
            );

            details.put(
                "avatar",
                "/api/editorial/authors/"
                + UriUtils.encodePathSegment(
                    id, StandardCharsets.UTF_8
                )
                + "/avatar?v=" + UUID.randomUUID()
            );
        }

        try {
            db.update(
                """
                UPDATE author_profiles
                SET public_name=?, name_key=?,
                    biography=?, details=?
                WHERE id=?
                """,
                name, key, bio,
                json.writeValueAsString(details), id
            );
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(
                CONFLICT,
                "Este nome público já está em utilização."
            );
        }

        institution.audit(
            member.id(), "PROFILE_UPDATED", id
        );

        db.update("UPDATE export_queue SET dirty=TRUE WHERE singleton=1");

        return Map.of(
            "id", id,
            "name", name,
            "bio", bio,
            "avatar", details.path("avatar").asString(""),
            "links", links
        );
    }

    @GetMapping("/{id}/avatar")
    public ResponseEntity<byte[]> avatar(
        @PathVariable String id
    ) {
        Avatar image = db.query(
            """
            SELECT a.content_type, a.content
            FROM author_avatars a
            JOIN author_profiles p ON p.id=a.author_id
            WHERE p.id=?
            AND (
                p.admitted=TRUE
                OR p.id IN ('arthur','imperivm')
            )
            """,
            (rs, row) -> new Avatar(
                rs.getString(1), rs.getBytes(2)
            ),
            id
        ).stream().findFirst().orElseThrow(
            () -> new ResponseStatusException(NOT_FOUND)
        );

        return ResponseEntity.ok()
            .contentType(
                MediaType.parseMediaType(image.type())
            )
            .cacheControl(CacheControl.noStore())
            .header("X-Content-Type-Options", "nosniff")
            .body(image.content());
    }

    private static String clean(
        String value, int max
    ) {
        String result = value == null ? "" : value.strip();

        if (result.length() > max) {
            throw new ResponseStatusException(
                BAD_REQUEST, "Campo excede o limite permitido."
            );
        }

        return result;
    }

    private static String publicUrl(String value) {
        String result = clean(value, 500);

        if (result.isBlank()) return "";

        try {
            URI uri = URI.create(result);

            if (
                !"https".equalsIgnoreCase(uri.getScheme())
                || uri.getHost() == null
                || uri.getUserInfo() != null
            ) {
                throw new IllegalArgumentException();
            }

            return result;

        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(
                BAD_REQUEST, "Informe um endereço HTTPS válido."
            );
        }
    }

    private static Avatar decodeAvatar(String base64) {
        final int max = 2 * 1024 * 1024;

        try {
            if (base64.length() > 2_800_000) {
                throw new IllegalArgumentException();
            }

            byte[] bytes = Base64.getDecoder().decode(base64);

            if (bytes.length > max) {
                throw new IllegalArgumentException();
            }

            try (
                var input = ImageIO.createImageInputStream(
                    new ByteArrayInputStream(bytes)
                )
            ) {
                var readers = ImageIO.getImageReaders(input);

                if (!readers.hasNext()) {
                    throw new IllegalArgumentException();
                }

                var reader = readers.next();

                try {
                    reader.setInput(input, true, true);

                    String format = reader.getFormatName();

                    boolean png = format.equalsIgnoreCase("png");
                    boolean jpeg = format.equalsIgnoreCase("jpeg");

                    if (!png && !jpeg) {
                        throw new IllegalArgumentException();
                    }

                    if (
                        reader.getWidth(0) > 2048
                        || reader.getHeight(0) > 2048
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

                    if (output.size() > 4 * 1024 * 1024) {
                        throw new IllegalArgumentException();
                    }

                    return new Avatar(
                        png ? "image/png" : "image/jpeg",
                        output.toByteArray()
                    );

                } finally {
                    reader.dispose();
                }
            }
        } catch (Exception ex) {
            throw new ResponseStatusException(
                BAD_REQUEST,
                "Fotografia inválida. Use JPEG ou PNG, "
                + "até 2 MB e 2048 x 2048 pixels."
            );
        }
    }
}
