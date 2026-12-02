package br.com.imperiobitcoin.editorial;

import org.slf4j.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Component;

@Component
@EnableScheduling
@ConditionalOnProperty(name="imperio.workers",matchIfMissing=true)
class EditorialWorkers {
    private static final Logger LOG=LoggerFactory.getLogger(EditorialWorkers.class);
    private final DocumentExport documents;
    EditorialWorkers(DocumentExport documents){this.documents=documents;}
    @Scheduled(fixedDelay=5000)
    void export() {
        try {documents.reconcile(false);}
        catch(Exception ex){LOG.warn("Exportação editorial pendente: {}",ex.getClass().getSimpleName());}
    }
}
