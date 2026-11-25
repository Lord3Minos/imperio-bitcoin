package br.com.imperiobitcoin.editorial;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

@RestController
@RequestMapping("/api/posts")
public class CatalogController {
    private final Path catalog;
    private final JsonMapper json;

    public CatalogController(@Value("${imperio.catalog}") Path catalog, JsonMapper json) {
        this.catalog = catalog;
        this.json = json;
    }

    @GetMapping
    public JsonNode list() {
        try (var input = Files.newInputStream(catalog)) {
            JsonNode data = json.readTree(input);
            if (data == null || !data.path("posts").isArray()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Catálogo editorial inválido");
            }
            return data;
        } catch (IOException | tools.jackson.core.JacksonException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Catálogo editorial indisponível", ex);
        }
    }

    @GetMapping("/{slug}")
    public JsonNode find(@PathVariable String slug) {
        for (JsonNode post : list().path("posts")) {
            if (slug.equals(post.path("slug").asString())) {
                return post;
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Postagem não encontrada");
    }
}
