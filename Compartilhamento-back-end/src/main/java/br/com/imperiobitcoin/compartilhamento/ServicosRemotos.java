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

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Component
class ServicosRemotos {
    static final String INTERNAL_HEADER = "X-Imperio-Internal";
    private final RestClient editorial;
    private final RestClient cadastro;
    private final RestClient notificacao;
    private final String internalKey;
    private final Map<String, UUID> authorAccounts;

    ServicosRemotos(@Value("${imperio.editorial-url}") String editorialUrl,
                    @Value("${imperio.cadastro-url}") String cadastroUrl,
                    @Value("${imperio.notificacao-url}") String notificacaoUrl,
                    @Value("${imperio.internal-key}") String internalKey,
                    @Value("${imperio.author-accounts}") String authorAccounts) {
        if (internalKey.isBlank()) throw new IllegalArgumentException("Configure IMPERIO_INTERNAL_KEY");
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(2));
        editorial = RestClient.builder().baseUrl(editorialUrl).requestFactory(factory).build();
        cadastro = RestClient.builder().baseUrl(cadastroUrl).requestFactory(factory).build();
        notificacao = RestClient.builder().baseUrl(notificacaoUrl).requestFactory(factory).build();
        this.internalKey = internalKey;
        this.authorAccounts = parseAuthorAccounts(authorAccounts);
    }

    UUID identify(String authorization) {
        if (authorization == null || authorization.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar");
        }
        try {
            Identity identity = cadastro.get().uri("/internal/sessao")
                    .header("Authorization", authorization).header(INTERNAL_HEADER, internalKey)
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

    UUID requireNewsAuthor(String slug) {
        JsonNode post;
        try {
            post = editorial.get().uri("/api/posts/{slug}", slug).retrieve().body(JsonNode.class);
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 404) {
                throw newsNotFound();
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Editorial indisponível", ex);
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Editorial indisponível", ex);
        }
        if (post == null || !"noticias".equals(post.path("category").asString())
                || post.path("_missing").asBoolean(false)) {
            throw newsNotFound();
        }
        UUID author = newsAuthor(post);
        if (author == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "O autor editorial da notícia precisa de uma conta vinculada");
        }
        return author;
    }

    void requireInternalKey(String incomingKey) {
        if (!MessageDigest.isEqual(internalKey.getBytes(StandardCharsets.UTF_8),
                incomingKey.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private UUID newsAuthor(JsonNode post) {
        String account = post.path("authorAccountId").asString("");
        if (account.isBlank()) {
            return authorAccounts.get(post.path("authorId").asString(""));
        }
        try {
            return UUID.fromString(account);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    List<String> legacyPostsBy(UUID author, List<String> legacySlugs) {
        if (legacySlugs.isEmpty()) {
            return List.of();
        }
        JsonNode catalog;
        try {
            catalog = editorial.get().uri("/api/posts").retrieve().body(JsonNode.class);
        } catch (RestClientException ex) {
            // A consulta dos compartilhamentos existentes pode prosseguir durante a indisponibilidade.
            return List.of();
        }
        var pending = Set.copyOf(legacySlugs);
        var posts = new ArrayList<String>();
        for (JsonNode post : catalog == null ? List.<JsonNode>of() : catalog.path("posts")) {
            String slug = post.path("slug").asString("");
            if (pending.contains(slug) && author.equals(newsAuthor(post))) {
                posts.add(slug);
            }
        }
        posts.sort(String::compareTo);
        return posts;
    }

    private static Map<String, UUID> parseAuthorAccounts(String config) {
        var assignments = new HashMap<String, UUID>();
        if (config.isBlank()) {
            return Map.of();
        }
        for (String entry : config.split(",", -1)) {
            String[] fields = entry.strip().split("=", 2);
            if (fields.length != 2 || fields[0].isBlank()) {
                throw new IllegalArgumentException("Configure IMPERIO_AUTHOR_ACCOUNTS no formato authorId=UUID");
            }
            UUID account = UUID.fromString(fields[1].strip());
            if (assignments.putIfAbsent(fields[0].strip(), account) != null) {
                throw new IllegalArgumentException("Autor repetido em IMPERIO_AUTHOR_ACCOUNTS: " + fields[0].strip());
            }
        }
        return Map.copyOf(assignments);
    }

    private static ResponseStatusException newsNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Notícia disponível não encontrada");
    }

    void send(ShareService.ViewEvent event) {
        var notification = new NotificationEvent(event.id(), event.recipientId(), "SHARE_VIEWED",
                "Nova visualização", "Seu compartilhamento recebeu uma nova visualização.",
                event.shareId(), event.shareId(), event.slug(), event.occurredAt());
        var response = notificacao.post().uri("/internal/notificacoes")
                .header(INTERNAL_HEADER, internalKey).body(notification).retrieve().toBodilessEntity();
        if (response.getStatusCode().value() != 204) {
            throw new RestClientException("Resposta inesperada de Notificações");
        }
    }

    private record Identity(UUID id) {}
    // A versão anterior de Notificações recebe shareId, e a atual usa referenceId.
    private record NotificationEvent(UUID id, UUID recipientId, String type, String title, String message,
                                     UUID referenceId, UUID shareId, String slug, OffsetDateTime occurredAt) {}
}
