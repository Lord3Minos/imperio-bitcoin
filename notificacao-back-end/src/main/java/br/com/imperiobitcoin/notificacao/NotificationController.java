package br.com.imperiobitcoin.notificacao;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.UUID;

@RestController
public class NotificationController {
    private final NotificationService notifications;
    private final CadastroClient cadastro;
    private final byte[] internalKey;

    public NotificationController(NotificationService notifications, CadastroClient cadastro,
                                  @Value("${imperio.internal-key}") String internalKey) {
        if (internalKey.isBlank()) {
            throw new IllegalArgumentException("Configure IMPERIO_INTERNAL_KEY com um valor não vazio");
        }
        this.notifications = notifications;
        this.cadastro = cadastro;
        this.internalKey = internalKey.getBytes(StandardCharsets.UTF_8);
    }

    @PostMapping("/internal/notificacoes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void receive(@RequestHeader(value = "X-Imperio-Internal", defaultValue = "") String key,
                        @RequestBody NotificationService.NotificationEvent event) {
        if (!MessageDigest.isEqual(internalKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        notifications.receive(event);
    }

    @GetMapping("/api/notificacoes")
    public ResponseEntity<List<NotificationService.Notification>> list(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        UUID recipient = cadastro.identify(authorization);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(notifications.list(recipient));
    }

    @PatchMapping("/api/notificacoes/{id}/lida")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable UUID id,
                         @RequestHeader(value = "Authorization", required = false) String authorization) {
        notifications.markRead(cadastro.identify(authorization), id);
    }
}
