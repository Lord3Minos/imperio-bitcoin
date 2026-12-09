package br.com.imperiobitcoin.editorial;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
class EditorialAccounts {
    private final JdbcTemplate db;
    private final EditorialClients clients;

    EditorialAccounts(JdbcTemplate db, EditorialClients clients) {
        this.db = db;
        this.clients = clients;
    }

    EditorialClients.Identity authenticate(String authorization) {
        var identity = clients.identify(authorization);
        remember(identity);
        return identity;
    }

    void remember(EditorialClients.Identity identity) {
        db.update("MERGE INTO editorial_accounts (account_id, username) KEY(account_id) VALUES (?, ?)",
                identity.id(), identity.username());
    }

    EditorialClients.Identity find(UUID id) {
        var known = db.query("SELECT username FROM editorial_accounts WHERE account_id = ?",
                (rs, row) -> new EditorialClients.Identity(id, rs.getString("username")), id);
        if (!known.isEmpty()) return known.get(0);

        List<EditorialClients.Identity> found;
        try {
            found = clients.accounts(id);
        } catch (RestClientException ex) {
            throw EditorialClients.unavailable("Cadastro", ex);
        }
        if (found.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Perfil não encontrado");
        var identity = found.get(0);
        remember(identity);
        return identity;
    }

    List<UUID> recipients() {
        return clients.accounts(null).stream().map(EditorialClients.Identity::id).toList();
    }
}
