package br.com.imperiobitcoin.compartilhamento;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;

@Component
class NotificationPublisher {
    private static final Logger LOG = LoggerFactory.getLogger(NotificationPublisher.class);
    private final ShareService shares;
    private final ServicosRemotos remote;
    private boolean awaitingRecovery;

    NotificationPublisher(ShareService shares, ServicosRemotos remote) {
        this.shares = shares;
        this.remote = remote;
    }

    @Scheduled(fixedDelay = 2_000)
    void publishPending() {
        for (ShareService.ViewEvent event : shares.pendingEvents()) {
            try {
                remote.send(event);
            } catch (RestClientException ex) {
                if (!awaitingRecovery) {
                    LOG.warn("Notificações indisponível. Evento {} permanece pendente", event.id());
                    awaitingRecovery = true;
                }
                return;
            }
            shares.markSent(event.id());
            if (awaitingRecovery) {
                LOG.info("Entrega a Notificações retomada");
                awaitingRecovery = false;
            }
        }
    }
}
