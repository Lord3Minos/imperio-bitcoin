package br.com.imperiobitcoin.cadastro;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;

@Service
public class Accounts {
    private final JdbcTemplate db;
    private final JwtSessions jwtSessions;
    private final byte[] dummySalt = Credenciais.randomBytes(16);

    public Accounts(JdbcTemplate db, JwtSessions jwtSessions) {
        this.db = db;
        this.jwtSessions = jwtSessions;
    }

    @Transactional
    public Challenge challenge(String username) {
        String normalized = normalizeUsername(username);
        String nonce = Credenciais.nonce();
        var expiresAt = OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(5);
        db.update("DELETE FROM auth_challenges WHERE expires_at <= CURRENT_TIMESTAMP");
        db.update("INSERT INTO auth_challenges (nonce, username, expires_at) VALUES (?, ?, ?)",
                nonce, normalized, expiresAt);
        return new Challenge(nonce, challengeMessage(normalized, nonce), expiresAt);
    }

    @Transactional
    public Registration register(String username, String publicAddress, String nonce, String signature) {
        String normalized = normalizeUsername(username);
        if (java.util.Set.of("arthursandes", "arthur", "imperivm", "imperium", "imperivmbitcoin", "imperiumbitcoin", "imperiobitcoin", "imperator").contains(normalized.replace("_", ""))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Nome institucional reservado");
        }
        String address = normalizeAddress(publicAddress);
        authenticateChallenge(normalized, address, nonce, signature);
        UUID id = UUID.randomUUID();

        try {
            db.update("INSERT INTO accounts (id, username, public_address) VALUES (?, ?, ?)",
                    id, normalized, address);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Nome de usuário ou endereço público já cadastrado");
        }
        return new Registration(new Identity(id, normalized));
    }

    @Transactional
    public Login login(String username, String nonce, String signature) {
        String normalized = normalizeUsername(username);
        var account = db.query("SELECT id, public_address FROM accounts WHERE username_key = ? AND public_address IS NOT NULL",
                (rs, row) -> new AccountKey(rs.getObject("id", UUID.class), rs.getString("public_address")), normalized)
                .stream().findFirst().orElseThrow(Accounts::unauthorized);
        authenticateChallenge(normalized, account.address(), nonce, signature);

        var issuedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        var expiresAt = issuedAt.plus(24, ChronoUnit.HOURS).atOffset(ZoneOffset.UTC);
        String token = jwtSessions.issue(account.id(), issuedAt, expiresAt.toInstant());
        db.update("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)",
                Credenciais.sha256(token), account.id(), expiresAt);
        return new Login(new Identity(account.id(), normalized), token, expiresAt);
    }

    @Transactional
    public Registration migrate(String username, String mnemonic, String publicAddress, String nonce, String signature) {
        String normalized = normalizeUsername(username);
        String address = normalizeAddress(publicAddress);
        if (mnemonic == null || mnemonic.length() > 300) {
            throw unauthorized();
        }
        String phrase = mnemonic.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        if (phrase.split(" ").length != 22) {
            throw unauthorized();
        }

        var account = db.query("SELECT id, salt, mnemonic_hash FROM accounts WHERE username_key = ? AND public_address IS NULL",
                (rs, row) -> new LegacyAccount(rs.getObject("id", UUID.class), rs.getBytes("salt"),
                        rs.getBytes("mnemonic_hash")), normalized).stream().findFirst().orElse(null);
        byte[] hash = Credenciais.legacyMnemonicHash(phrase, account == null ? dummySalt : account.salt());
        if (account == null || !MessageDigest.isEqual(account.hash(), hash)) {
            throw unauthorized();
        }
        authenticateChallenge(normalized, address, nonce, signature);
        try {
            if (db.update("""
                    UPDATE accounts SET public_address = ?, salt = NULL, mnemonic_hash = NULL
                    WHERE id = ? AND public_address IS NULL
                    """, address, account.id()) != 1) {
                throw unauthorized();
            }
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Endereço público já cadastrado");
        }
        return new Registration(new Identity(account.id(), normalized));
    }

    public Identity identify(String authorization) {
        var identities = db.query("""
                SELECT a.id, a.username FROM sessions s
                JOIN accounts a ON a.id = s.account_id
                WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP
                """, (rs, row) -> new Identity(rs.getObject("id", UUID.class), rs.getString("username")),
                sessionHash(authorization));
        if (identities.isEmpty()) {
            throw unauthorized();
        }
        return identities.get(0);
    }

    boolean isFounder(UUID id) {
        return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM founding_account WHERE account_id=?)", Boolean.class, id));
    }

    public void logout(String authorization) {
        db.update("DELETE FROM sessions WHERE token_hash = ?", sessionHash(authorization));
    }

    private void authenticateChallenge(String username, String address, String nonce, String signature) {
        if (nonce == null || !nonce.matches("[A-Za-z0-9_-]{43}")) {
            throw unauthorized();
        }
        int consumed = db.update("""
                DELETE FROM auth_challenges WHERE nonce = ? AND username = ? AND expires_at > CURRENT_TIMESTAMP
                """, nonce, username);
        if (consumed != 1 || !Credenciais.validSignature(address, challengeMessage(username, nonce), signature)) {
            throw unauthorized();
        }
    }

    private static String challengeMessage(String username, String nonce) {
        return "Império Bitcoin — Autenticação\nUsuário: " + username + "\nNonce: " + nonce;
    }

    private byte[] sessionHash(String authorization) {
        if (authorization == null || authorization.length() > 1024
                || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw unauthorized();
        }
        String token = authorization.substring(7);
        if (!token.matches("[A-Za-z0-9_-]{43}") && !jwtSessions.hasValidSignature(token)) {
            throw unauthorized();
        }
        return Credenciais.sha256(token);
    }

    private static String normalizeAddress(String publicAddress) {
        if (publicAddress == null || !publicAddress.matches("(?i)0x[0-9a-f]{40}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Endereço público inválido");
        }
        return publicAddress.toLowerCase(Locale.ROOT);
    }

    private static String normalizeUsername(String username) {
        String normalized = username == null ? "" : username.strip().toLowerCase(Locale.ROOT);
        if (!normalized.matches("[a-z0-9_]{3,32}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use de 3 a 32 letras, números ou sublinhados");
        }
        return normalized;
    }

    private static ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credencial inválida ou sessão expirada");
    }

    private record AccountKey(UUID id, String address) {}
    private record LegacyAccount(UUID id, byte[] salt, byte[] hash) {}
    public record Identity(UUID id, String username) {}
    public record Challenge(String nonce, String message, OffsetDateTime expiresAt) {}
    public record Registration(Identity account) {}
    public record Login(Identity account, String token, OffsetDateTime expiresAt) {}
}
