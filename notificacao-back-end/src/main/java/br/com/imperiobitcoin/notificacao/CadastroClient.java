package br.com.imperiobitcoin.notificacao;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.UUID;

@Component
class CadastroClient {
    private final RestClient cadastro;

    CadastroClient(@Value("${imperio.cadastro-url}") String cadastroUrl,
                   @Value("${imperio.internal-key}") String internalKey) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(2));
        cadastro = RestClient.builder().baseUrl(cadastroUrl).requestFactory(factory)
                .defaultHeader("X-Imperio-Internal", internalKey).build();
    }

    UUID identify(String authorization) {
        if (authorization == null || authorization.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar");
        }
        Identity identity;
        try {
            identity = cadastro.get().uri("/internal/sessao")
                    .header("Authorization", authorization)
                    .retrieve()
                    .onStatus(status -> status.value() == 401, (request, response) -> {
                        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada");
                    })
                    .body(Identity.class);
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cadastro indisponível", ex);
        }
        if (identity == null || identity.id() == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cadastro indisponível");
        }
        return identity.id();
    }

    private record Identity(UUID id) {}
}
