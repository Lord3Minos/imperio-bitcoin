package br.com.imperiobitcoin.notificacao;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
public class NotificationController {
    private final JdbcTemplate db;
    private final RestClient cadastro;
    private final String internalKey;

    public NotificationController(JdbcTemplate db,
                                  @Value("${imperio.cadastro-url}") String cadastroUrl,
                                  @Value("${imperio.internal-key}") String internalKey) {
        this.db = db;
        this.internalKey = internalKey;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(2));
        cadastro = RestClient.builder().baseUrl(cadastroUrl).requestFactory(factory).build();
    }

    @PostMapping("/internal/notificacoes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void receive(@RequestHeader(value = "X-Imperio-Internal", defaultValue = "") String key,
                        @RequestBody ViewEvent event) {
        if (!MessageDigest.isEqual(internalKey.getBytes(StandardCharsets.UTF_8), key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        if (event.id() == null || event.recipientId() == null || event.shareId() == null
                || event.slug() == null || event.slug().isBlank() || event.slug().length() > 160
                || event.occurredAt() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Evento de visualização incompleto");
        }
        try {
            db.update("""
                    INSERT INTO notifications (id, recipient_id, share_id, post_slug, occurred_at)
                    VALUES (?, ?, ?, ?, ?)
                    """, event.id(), event.recipientId(), event.shareId(), event.slug(), event.occurredAt());
        } catch (DuplicateKeyException ex) {
            // A entrega anterior já foi confirmada pelo banco.
        }
    }

    record EditorialEvent(UUID id,String event_type,UUID recipient,String subject,OffsetDateTime occurred_at) {}
    @PostMapping("/internal/editorial-events")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void editorial(@RequestHeader(value="X-Imperio-Internal",defaultValue="") String key,@RequestBody EditorialEvent event) {
        if (!MessageDigest.isEqual(internalKey.getBytes(StandardCharsets.UTF_8),key.getBytes(StandardCharsets.UTF_8)))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (event.id()==null || event.recipient()==null || event.occurred_at()==null || event.subject()==null || event.subject().length()>160 ||
            event.event_type()==null || !java.util.Set.of("ADMISSION_SUBMITTED","ADMISSION_APPROVED","ADMISSION_REJECTED",
            "EDITORIAL_CREDENTIAL_GRANTED","EDITORIAL_CREDENTIAL_REVOKED","ARTICLE_PUBLISHED").contains(event.event_type()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Evento editorial inválido");
        try {
            db.update("INSERT INTO notifications(id,recipient_id,post_slug,event_type,occurred_at) VALUES(?,?,?,?,?)",
                    event.id(),event.recipient(),event.subject(),event.event_type(),event.occurred_at());
        } catch (DuplicateKeyException delivered) { /* Reentrega do mesmo evento. */ }
    }

    @GetMapping("/api/notificacoes")
    public ResponseEntity<List<Notification>> list(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        List<Notification> notices = db.query("""
                SELECT id, share_id, post_slug, occurred_at, read_at,event_type FROM notifications
                WHERE recipient_id = ? ORDER BY occurred_at DESC, id FETCH FIRST 100 ROWS ONLY
                """, (rs, row) -> new Notification(rs.getObject("id", UUID.class), rs.getObject("share_id", UUID.class),
                rs.getString("post_slug"), rs.getObject("occurred_at", OffsetDateTime.class),
                rs.getObject("read_at", OffsetDateTime.class),rs.getString("event_type")), identify(authorization));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(notices);
    }

    @PatchMapping("/api/notificacoes/{id}/lida")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable UUID id,
                         @RequestHeader(value = "Authorization", required = false) String authorization) {
        int updated = db.update("""
                UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
                WHERE id = ? AND recipient_id = ?
                """, id, identify(authorization));
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notificação não encontrada");
        }
    }

    private UUID identify(String authorization) {
        if (authorization == null || authorization.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar");
        }
        try {
            Identity identity = cadastro.get().uri("/internal/sessao")
                    .header("Authorization", authorization).header("X-Imperio-Internal", internalKey)
                    .retrieve().body(Identity.class);
            if (identity != null && identity.id() != null) {
                return identity.id();
            }
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 401) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada");
            }
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cadastro indisponível", ex);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cadastro indisponível");
    }

    private record Identity(UUID id) {}
    record ViewEvent(UUID id, UUID recipientId, UUID shareId, String slug, OffsetDateTime occurredAt) {}
    record Notification(UUID id, UUID shareId, String slug, OffsetDateTime occurredAt, OffsetDateTime readAt,String type) {}
}
