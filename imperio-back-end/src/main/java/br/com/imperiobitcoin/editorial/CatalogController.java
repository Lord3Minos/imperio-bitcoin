package br.com.imperiobitcoin.editorial;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

@RestController
class CatalogController {
    private final EditorialCatalog catalog;
    private final EditorialAccounts accounts;
    private final EditorialTraffic traffic;

    CatalogController(EditorialCatalog catalog, EditorialAccounts accounts, EditorialTraffic traffic) {
        this.catalog = catalog;
        this.accounts = accounts;
        this.traffic = traffic;
    }

    @GetMapping("/api/posts")
    JsonNode list() {
        return catalog.list();
    }

    @GetMapping("/api/posts/{slug}")
    JsonNode find(@PathVariable String slug) {
        return catalog.find(slug);
    }

    @PostMapping(value = "/api/posts", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    JsonNode publish(@RequestHeader(value = "Authorization", required = false) String authorization,
                     @RequestBody EditorialCatalog.Draft draft) {
        return catalog.publish(accounts.authenticate(authorization), draft, List.of());
    }

    @PostMapping(value = "/api/posts", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    JsonNode publishWithPhotos(@RequestHeader(value = "Authorization", required = false) String authorization,
                               @RequestParam String title, @RequestParam(required = false) String body,
                               @RequestParam(value = "fotos", required = false) List<MultipartFile> photos) {
        return catalog.publish(accounts.authenticate(authorization), new EditorialCatalog.Draft(title, null, body),
                photos == null ? List.of() : photos);
    }

    @GetMapping("/api/posts/{slug}/fotos/{number}")
    ResponseEntity<byte[]> image(@PathVariable String slug, @PathVariable int number) {
        var image = catalog.image(slug, number);
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePublic())
                .contentType(MediaType.parseMediaType(image.contentType())).header("X-Content-Type-Options", "nosniff")
                .body(image.content());
    }

    @PostMapping("/api/posts/{slug}/views")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void view(@PathVariable String slug, @RequestBody Visit visit) {
        if (visit.visitorId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de visitante obrigatório");
        }
        var post = catalog.find(slug);
        if ("noticias".equals(post.path("category").asString()) && !post.path("_missing").asBoolean(false)) {
            traffic.direct(post, visit.visitorId());
        }
    }

    record Visit(UUID visitorId) {}
}
