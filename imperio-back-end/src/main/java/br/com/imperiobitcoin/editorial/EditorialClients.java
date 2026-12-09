package br.com.imperiobitcoin.editorial;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.net.http.HttpClient;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Component
class EditorialClients {
    private static final String INTERNAL = "X-Imperio-Internal";
    private final RestClient cadastro;
    private final RestClient compartilhamento;
    private final RestClient notificacao;
    private final String internalKey;

    EditorialClients(@Value("${imperio.cadastro-url}") String cadastroUrl,
                     @Value("${imperio.compartilhamento-url}") String compartilhamentoUrl,
                     @Value("${imperio.notificacao-url}") String notificacaoUrl,
                     @Value("${imperio.internal-key}") String internalKey) {
        if (internalKey.isBlank()) throw new IllegalArgumentException("Configure IMPERIO_INTERNAL_KEY");
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2)).build());
        factory.setReadTimeout(Duration.ofSeconds(3));
        cadastro = RestClient.builder().requestFactory(factory).baseUrl(cadastroUrl).build();
        compartilhamento = RestClient.builder().requestFactory(factory).baseUrl(compartilhamentoUrl).build();
        notificacao = RestClient.builder().requestFactory(factory).baseUrl(notificacaoUrl).build();
        this.internalKey = internalKey;
    }

    Identity identify(String authorization) {
        if (authorization == null || authorization.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre na sua conta");
        }
        try {
            var identity = cadastro.get().uri("/internal/sessao").header(INTERNAL, internalKey)
                    .header(HttpHeaders.AUTHORIZATION, authorization).retrieve().body(Identity.class);
            if (identity == null || identity.id() == null || identity.username() == null) {
                throw new RestClientException("Resposta inválida do Cadastro");
            }
            return identity;
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 401) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada");
            }
            throw unavailable("Cadastro", ex);
        } catch (RestClientException ex) {
            throw unavailable("Cadastro", ex);
        }
    }

    List<Identity> accounts(UUID id) {
        var identities = cadastro.get().uri(builder -> builder.path("/internal/contas")
                        .queryParamIfPresent("id", Optional.ofNullable(id)).build())
                .header(INTERNAL, internalKey).retrieve().body(new ParameterizedTypeReference<List<Identity>>() {});
        if (identities == null) throw new RestClientException("Resposta inválida do Cadastro");
        return identities;
    }

    List<PostViews> postViews(List<String> slugs) {
        var views = compartilhamento.post().uri("/internal/compartilhamentos/metricas")
                .header(INTERNAL, internalKey).body(slugs).retrieve()
                .body(new ParameterizedTypeReference<List<PostViews>>() {});
        if (views == null) throw new RestClientException("Resposta inválida do Compartilhamento");
        return views;
    }

    void notify(NotificationEvent event) {
        notificacao.post().uri("/internal/notificacoes").header(INTERNAL, internalKey)
                .body(event).retrieve().toBodilessEntity();
    }

    ResponseEntity<byte[]> proxy(HttpMethod method, String path, String authorization, JsonNode body) {
        RestClient client = path.startsWith("/api/auth/") ? cadastro
                : path.startsWith("/api/notificacoes") ? notificacao : compartilhamento;
        try {
            var request = client.method(method).uri(path);
            if (authorization != null) request.header(HttpHeaders.AUTHORIZATION, authorization);
            if (body != null) request.contentType(MediaType.APPLICATION_JSON).body(body);
            return request.exchange((sent, response) -> {
                var result = ResponseEntity.status(response.getStatusCode()).cacheControl(CacheControl.noStore());
                var type = response.getHeaders().getContentType();
                if (type != null) result.contentType(type);
                return result.body(response.getBody().readAllBytes());
            });
        } catch (RestClientException ex) {
            throw unavailable("Serviço solicitado", ex);
        }
    }

    static ResponseStatusException unavailable(String service, Exception cause) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, service + " indisponível", cause);
    }

    record Identity(UUID id, String username) {}
    record PostViews(String slug, long totalViews, Set<UUID> rootVisitors) {}
    record NotificationEvent(UUID id, UUID recipientId, String type, String title, String message,
                             UUID referenceId, String slug, OffsetDateTime occurredAt) {}
}
