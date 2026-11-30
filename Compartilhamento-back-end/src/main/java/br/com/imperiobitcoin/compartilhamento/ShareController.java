package br.com.imperiobitcoin.compartilhamento;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/compartilhamentos")
public class ShareController {
    private final ShareService shares;
    private final ServicosRemotos remote;

    public ShareController(ShareService shares, ServicosRemotos remote) {
        this.shares = shares;
        this.remote = remote;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ShareService.Share create(@RequestHeader(value = "Authorization", required = false) String authorization,
                                     @RequestBody CreateShare body) {
        UUID owner = remote.identify(authorization);
        String slug = validatedSlug(body.slug());
        UUID author = remote.requireNewsAuthor(slug);
        return shares.create(owner, slug, author, body.parentId());
    }

    @GetMapping("/meus")
    public ResponseEntity<List<ShareService.Share>> mine(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        UUID owner = remote.identify(authorization);
        if (remote.isAuthor(owner)) {
            shares.attachLegacyRoots(owner, remote.legacyPostsBy(owner, shares.legacyPostSlugs()));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(shares.ownedBy(owner));
    }

    @PostMapping("/{id}/views")
    public ViewResult view(@PathVariable UUID id, @RequestBody RecordView body) {
        if (body.visitorId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de visitante obrigatório");
        }
        return new ViewResult(shares.recordView(id, validatedSlug(body.slug()), body.visitorId()));
    }

    private static String validatedSlug(String slug) {
        if (slug == null || slug.length() > 160 || !slug.matches("[a-z0-9]+(?:-[a-z0-9]+)*")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Slug de notícia inválido");
        }
        return slug;
    }

    record CreateShare(String slug, UUID parentId) {}
    record RecordView(String slug, UUID visitorId) {}
    record ViewResult(boolean counted) {}
}
