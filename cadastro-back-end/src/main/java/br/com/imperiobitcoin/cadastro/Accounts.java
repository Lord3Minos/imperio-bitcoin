package br.com.imperiobitcoin.cadastro;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.UUID;

@Service
public class Accounts {
    private final JdbcTemplate db;
    private final byte[] dummySalt = Credenciais.randomBytes(16);

    public Accounts(JdbcTemplate db) {
        this.db = db;
    }

    public Registration register(String username) {
        String normalized = normalizeUsername(username);
        String mnemonic = Credenciais.mnemonic();
        UUID id = UUID.randomUUID();
        byte[] salt = Credenciais.randomBytes(16);

        try {
            db.update("INSERT INTO accounts (id, username, salt, mnemonic_hash) VALUES (?, ?, ?, ?)",
                    id, normalized, salt, Credenciais.mnemonicHash(mnemonic, salt));
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Nome de usuário já cadastrado");
        }
        return new Registration(new Identity(id, normalized), mnemonic);
    }

    public Login login(String username, String mnemonic) {
        String normalized = normalizeUsername(username);
        if (mnemonic == null || mnemonic.length() > 300) {
            throw unauthorized();
        }
        String phrase = mnemonic.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        if (phrase.split(" ").length != 22) {
            throw unauthorized();
        }

        var credentials = db.query("SELECT id, username, salt, mnemonic_hash FROM accounts WHERE username = ?",
                (rs, row) -> new Stored(new Identity(rs.getObject("id", UUID.class), rs.getString("username")),
                        rs.getBytes("salt"), rs.getBytes("mnemonic_hash")), normalized);
        Stored account = credentials.isEmpty() ? null : credentials.get(0);
        byte[] hash = Credenciais.mnemonicHash(phrase, account == null ? dummySalt : account.salt());
        if (account == null || !MessageDigest.isEqual(account.hash(), hash)) {
            throw unauthorized();
        }

        String token = Credenciais.sessionToken();
        var expiresAt = OffsetDateTime.now(ZoneOffset.UTC).plusHours(24);
        db.update("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)",
                Credenciais.sha256(token), account.identity().id(), expiresAt);
        return new Login(account.identity(), token, expiresAt);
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

    public void logout(String authorization) {
        db.update("DELETE FROM sessions WHERE token_hash = ?", sessionHash(authorization));
    }

    private static byte[] sessionHash(String authorization) {
        if (authorization == null || !authorization.matches("(?i:Bearer) [A-Za-z0-9_-]{43}")) {
            throw unauthorized();
        }
        return Credenciais.sha256(authorization.substring(7));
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

    private record Stored(Identity identity, byte[] salt, byte[] hash) {}
    public record Identity(UUID id, String username) {}
    public record Registration(Identity account, String mnemonic) {}
    public record Login(Identity account, String token, OffsetDateTime expiresAt) {}
}
