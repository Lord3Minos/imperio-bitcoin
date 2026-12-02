package br.com.imperiobitcoin.editorial;

import java.time.Duration;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;

@Component
class SessionAuthority {
    record Identity(UUID id, String username, boolean founder) {}
    private final RestClient cadastro;
    private final String key;
    SessionAuthority(@Value("${imperio.cadastro-url}") String url, @Value("${imperio.internal-key}") String key) {
        cadastro = client(url);
        this.key = key;
    }
    static RestClient client(String url) {
        var transport = new SimpleClientHttpRequestFactory();
        transport.setConnectTimeout(Duration.ofSeconds(2));
        transport.setReadTimeout(Duration.ofSeconds(2));
        return RestClient.builder().baseUrl(url).requestFactory(transport).build();
    }
    Identity verify(String token) {
        if (token == null || !token.startsWith("Bearer ") || token.length() > 1024)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre na sua conta.");
        try {
            var id = cadastro.get()
                         .uri("/internal/sessao")
                         .header("Authorization", token)
                         .header("X-Imperio-Internal", key)
                         .retrieve()
                         .body(Identity.class);
            if (id != null && id.id() != null && id.username() != null)
                return id;
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 401)
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão expirada");
        } catch (RestClientException ex) {
            // A indisponibilidade tem tratamento distinto de uma sessão inválida.
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cadastro indisponível");
    }
}
