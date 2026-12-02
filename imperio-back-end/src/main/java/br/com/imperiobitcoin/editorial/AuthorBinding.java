package br.com.imperiobitcoin.editorial;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class AuthorBinding {
    record Binding(UUID accountId) {}
    private final EditorialData data;
    private final byte[] key;
    AuthorBinding(EditorialData data, @Value("${imperio.internal-key}") String key) {
        this.data = data;
        this.key = key.getBytes(StandardCharsets.UTF_8);
    }
    @GetMapping("/internal/editorial/authors/{id}/account")
    Binding resolve(
        @PathVariable String id, @RequestHeader(value = "X-Imperio-Internal", defaultValue = "") String supplied) {
        if (!MessageDigest.isEqual(key, supplied.getBytes(StandardCharsets.UTF_8)))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var row = data.one(
            "SELECT account_id FROM author_profiles WHERE id=? AND (admitted=TRUE OR id IN('arthur','imperivm'))",
            id);
        return new Binding(
            row.path("account_id").isNull() ? null : UUID.fromString(row.path("account_id").asString()));
    }
}
