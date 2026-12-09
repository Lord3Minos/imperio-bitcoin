package br.com.imperiobitcoin.editorial;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@RestController
@RequestMapping("/api/perfis")
class ProfileController {
    private final Profiles profiles;
    private final EditorialAccounts accounts;

    ProfileController(Profiles profiles, EditorialAccounts accounts) {
        this.profiles = profiles;
        this.accounts = accounts;
    }

    @GetMapping("/{id}")
    Profiles.ProfilePage page(@PathVariable UUID id) {
        return profiles.page(accounts.find(id));
    }

    @GetMapping("/{id}/resumo")
    Profiles.Profile summary(@PathVariable UUID id) {
        return profiles.metadata(accounts.find(id));
    }

    @GetMapping("/me")
    ResponseEntity<Profiles.ProfilePage> mine(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profiles.page(accounts.authenticate(authorization)));
    }

    @GetMapping("/me/resumo")
    ResponseEntity<Profiles.Profile> mySummary(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profiles.metadata(accounts.authenticate(authorization)));
    }

    @PutMapping("/me")
    Profiles.Profile update(@RequestHeader(value = "Authorization", required = false) String authorization,
                            @RequestBody Profiles.Edit edit) {
        return profiles.update(accounts.authenticate(authorization), edit);
    }

    @PutMapping(value = "/me/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    Profiles.Profile upload(@RequestHeader(value = "Authorization", required = false) String authorization,
                            @RequestParam("foto") MultipartFile photo) {
        return profiles.savePhoto(accounts.authenticate(authorization), photo);
    }

    @GetMapping("/{id}/foto")
    ResponseEntity<byte[]> photo(@PathVariable UUID id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).contentType(MediaType.IMAGE_PNG)
                .header("X-Content-Type-Options", "nosniff").body(profiles.photo(id));
    }
}
