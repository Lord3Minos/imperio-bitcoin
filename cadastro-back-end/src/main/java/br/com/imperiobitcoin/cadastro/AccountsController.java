package br.com.imperiobitcoin.cadastro;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;
import java.util.List;
import java.util.UUID;

@RestController
public class AccountsController {
    private final Accounts accounts;
    private final byte[] keyHash;

    public AccountsController(Accounts accounts, @Value("${imperio.internal-key}") String key) {
        if (key.isBlank()) throw new IllegalArgumentException("Configure IMPERIO_INTERNAL_KEY");
        this.accounts = accounts;
        this.keyHash = Credenciais.sha256(key);
    }

    @PostMapping("/api/auth/cadastro")
    public ResponseEntity<Accounts.Registration> register(@RequestBody Registration body) {
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
                .body(accounts.register(body.username(), body.publicAddress(), body.nonce(), body.signature()));
    }

    @PostMapping("/api/auth/desafio")
    public ResponseEntity<Accounts.Challenge> challenge(@RequestBody Challenge body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(accounts.challenge(body.username()));
    }

    @PostMapping("/api/auth/login")
    public ResponseEntity<Accounts.Login> login(@RequestBody Login body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(accounts.login(body.username(), body.nonce(), body.signature()));
    }

    @PostMapping("/api/auth/migracao")
    public ResponseEntity<Accounts.Registration> migrate(@RequestBody Migration body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(accounts.migrate(body.username(), body.mnemonic(), body.publicAddress(), body.nonce(), body.signature()));
    }

    @PostMapping("/api/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestHeader(value = "Authorization", required = false) String authorization) {
        accounts.logout(authorization);
    }

    @GetMapping("/internal/sessao")
    public Accounts.Identity identify(@RequestHeader(value = "Authorization", required = false) String authorization,
                                      @RequestHeader(value = "X-Imperio-Internal", defaultValue = "") String key) {
        requireInternalKey(key);
        return accounts.identify(authorization);
    }

    @GetMapping("/internal/contas")
    public ResponseEntity<List<Accounts.Identity>> identities(
            @RequestHeader(value = "X-Imperio-Internal", defaultValue = "") String key,
            @RequestParam(required = false) UUID id) {
        requireInternalKey(key);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(accounts.identities(id));
    }

    private void requireInternalKey(String key) {
        if (!MessageDigest.isEqual(keyHash, Credenciais.sha256(key))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    record Challenge(String username) {}
    record Registration(String username, String publicAddress, String nonce, String signature) {}
    record Login(String username, String nonce, String signature) {}
    record Migration(String username, String mnemonic, String publicAddress, String nonce, String signature) {}
}
