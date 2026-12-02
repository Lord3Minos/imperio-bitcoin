package br.com.imperiobitcoin.editorial;

import static org.springframework.http.HttpStatus.*;

import java.text.Normalizer;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class Institution {
    private final JdbcTemplate db;
    Institution(JdbcTemplate db) {
        this.db = db;
    }

    record Member(UUID id, String username, String publicName, String authorId, String rank, List<String> areas,
        List<String> permissions) {
        void admin() {
            if (!rank.equals("IMPERATOR"))
                throw new ResponseStatusException(FORBIDDEN, "Exige Imperator");
        }
        void writer() {
            if (rank.equals("CIVIS"))
                throw new ResponseStatusException(FORBIDDEN, "Credencial editorial necessária");
        }
        void civis() {
            if (!rank.equals("CIVIS"))
                throw new ResponseStatusException(CONFLICT, "Já possui credencial editorial");
        }
    }
    @Transactional
    public Member member(SessionAuthority.Identity identity) {
        var id = identity.id();
        if (!db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM editorial_credentials WHERE account_id=?)", Boolean.class, id)) {
            try {
                db.update("INSERT INTO editorial_credentials(account_id) VALUES(?)", id);
            } catch (org.springframework.dao.DuplicateKeyException concurrentFirstVisit) {
                // A outra requisição da Conta já registrou o Civis. A próxima leitura bloqueia a linha.
            }
        }
        String rank = db.queryForObject(
            "SELECT rank_name FROM editorial_credentials WHERE account_id=? FOR UPDATE", String.class, id);
        if (identity.founder() && !"IMPERATOR".equals(rank)) {
            db.update("UPDATE editorial_credentials SET rank_name='IMPERATOR' WHERE account_id=?", id);
            for (String author : List.of("arthur", "imperivm")) {
                if (db.update(
                        "UPDATE author_profiles SET account_id=? WHERE id=? AND account_id IS NULL", id, author)
                    != 1)
                    throw new ResponseStatusException(CONFLICT, "Vínculo histórico conflitante ou ausente");
            }
            audit(id, "FOUNDATION_BOUND", "arthur/imperivm");
            rank = "IMPERATOR";
        }
        if ("IMPERATOR".equals(rank) && !identity.founder())
            throw new ResponseStatusException(FORBIDDEN, "Vínculo fundacional divergente");
        var profile = db.query("SELECT id, public_name FROM author_profiles WHERE account_id=? AND id<>'imperivm'",
                            (rs, n) -> List.of(rs.getString(1), rs.getString(2)), id)
                          .stream()
                          .findFirst()
                          .orElse(List.of("", identity.username()));
        boolean admin = "IMPERATOR".equals(rank);
        var areas = admin ? db.queryForList("SELECT id FROM competence_areas ORDER BY id", String.class)
                          : db.queryForList("SELECT area FROM credential_areas WHERE account_id=? ORDER BY area",
                                String.class, id);
        var permissions = new ArrayList<>(List.of("conta", "leitura", "scar", "notificacoes", "editais"));
        if ("CIVIS".equals(rank))
            permissions.addAll(List.of("candidatura", "convite"));
        else
            permissions.addAll(List.of("rascunhos", "tags", "publicar"));
        if (admin)
            permissions.addAll(List.of("institucional", "admissoes", "convites", "credenciais"));
        return new Member(id, identity.username(), profile.get(1), profile.get(0), rank, areas, permissions);
    }
    void audit(UUID actor, String action, String subject) {
        db.update("INSERT INTO institutional_audit(id,actor,operation,subject) VALUES (?,?,?,?)",
            UUID.randomUUID(), actor, action, subject);
    }
    static String key(String name) {
        return Normalizer.normalize(name, Normalizer.Form.NFKD)
            .replaceAll("\\p{M}+", "")
            .toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9]+", " ")
            .strip();
    }
}
