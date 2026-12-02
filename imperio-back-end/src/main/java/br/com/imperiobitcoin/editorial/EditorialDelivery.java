package br.com.imperiobitcoin.editorial;

import org.slf4j.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.*;

@Component
@ConditionalOnProperty(name = "imperio.workers", matchIfMissing = true)
class EditorialDelivery {
    private static final Logger LOG = LoggerFactory.getLogger(EditorialDelivery.class);
    private final EditorialData data;
    private final RestClient notices;
    private final String key;
    EditorialDelivery(EditorialData data, @Value("${imperio.notificacao-url}") String url,
        @Value("${imperio.internal-key}") String key) {
        this.data = data;
        this.notices = SessionAuthority.client(url);
        this.key = key;
    }
    @Scheduled(fixedDelay = 2000)
    void deliver() {
        for (var event : data.rows("SELECT id,event_type,subject,recipient,occurred_at FROM editorial_outbox "
                                   + "WHERE delivered=FALSE ORDER BY occurred_at,id FETCH FIRST 50 ROWS ONLY")) {
            try {
                notices.post()
                    .uri("/internal/editorial-events")
                    .header("X-Imperio-Internal", key)
                    .body(event)
                    .retrieve()
                    .toBodilessEntity();
                data.db.update(
                    "UPDATE editorial_outbox SET delivered=TRUE WHERE id=?", event.path("id").asString());
            } catch (RestClientException ex) {
                LOG.debug("Entrega pendente do evento {}", event.path("id").asString());
                return;
            }
        }
    }
}
