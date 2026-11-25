package br.com.imperiobitcoin.cadastro;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;

@RestController
public class AccountsController {
    private final Accounts accounts;
    private final byte[] keyHash;

    public AccountsController(Accounts accounts, @Value("${imperio.internal-key}") String key) {
        this.accounts = accounts;
        this.keyHash = Credenciais.sha256(key);
    }

    @PostMapping("/api/auth/cadastro")
    public ResponseEntity<Accounts.Registration> register(@RequestBody Registration body) {
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
                .body(accounts.register(body.username()));
    }

    @PostMapping("/api/auth/login")
    public ResponseEntity<Accounts.Login> login(@RequestBody Login body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(accounts.login(body.username(), body.mnemonic()));
    }

    @PostMapping("/api/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestHeader(value = "Authorization", required = false) String authorization) {
        accounts.logout(authorization);
    }

    @GetMapping("/internal/sessao")
    public Accounts.Identity identify(@RequestHeader(value = "Authorization", required = false) String authorization,
                                      @RequestHeader(value = "X-Imperio-Internal", defaultValue = "") String key) {
        if (!MessageDigest.isEqual(keyHash, Credenciais.sha256(key))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return accounts.identify(authorization);
    }

    record Registration(String username) {}
    record Login(String username, String mnemonic) {}
}
