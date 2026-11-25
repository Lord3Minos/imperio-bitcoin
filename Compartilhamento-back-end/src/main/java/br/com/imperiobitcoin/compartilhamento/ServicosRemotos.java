package br.com.imperiobitcoin.compartilhamento;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.UUID;

@Component
class ServicosRemotos {
    private final RestClient editorial;
    private final RestClient cadastro;
    private final RestClient notificacao;
    private final String internalKey;

    ServicosRemotos(@Value("${imperio.editorial-url}") String editorialUrl,
                    @Value("${imperio.cadastro-url}") String cadastroUrl,
                    @Value("${imperio.notificacao-url}") String notificacaoUrl,
                    @Value("${imperio.internal-key}") String internalKey) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(2));
        editorial = RestClient.builder().baseUrl(editorialUrl).requestFactory(factory).build();
        cadastro = RestClient.builder().baseUrl(cadastroUrl).requestFactory(factory).build();
        notificacao = RestClient.builder().baseUrl(notificacaoUrl).requestFactory(factory).build();
        this.internalKey = internalKey;
    }

    UUID identify(String authorization) {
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

    void requireNews(String slug) {
        try {
            JsonNode post = editorial.get().uri("/api/posts/{slug}", slug).retrieve().body(JsonNode.class);
            if (post != null && "noticias".equals(post.path("category").asString())
                    && !post.path("_missing").asBoolean(false)) {
                return;
            }
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() != 404) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Editorial indisponível", ex);
            }
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Editorial indisponível", ex);
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notícia disponível não encontrada");
    }

    void send(ShareService.ViewEvent event) {
        var response = notificacao.post().uri("/internal/notificacoes")
                .header("X-Imperio-Internal", internalKey).body(event).retrieve().toBodilessEntity();
        if (response.getStatusCode().value() != 204) {
            throw new RestClientException("Resposta inesperada de Notificações");
        }
    }

    private record Identity(UUID id) {}
}
