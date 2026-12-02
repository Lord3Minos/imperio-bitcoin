package br.com.imperiobitcoin.editorial;

import static br.com.imperiobitcoin.editorial.EditorialData.*;
import static org.springframework.http.HttpStatus.*;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

@Service
@Transactional
class Admission {
    private final EditorialData data;
    private final Institution institution;
    private static final SecureRandom RANDOM = new SecureRandom();
    Admission(EditorialData data, Institution institution) {
        this.data = data;
        this.institution = institution;
    }
    List<ObjectNode> notices() {
        var rows = data.rows("SELECT * FROM admission_notices ORDER BY created_at DESC");
        rows.forEach(n -> n.set("description", data.json.readTree(n.path("description").asString())));
        return rows;
    }
    Object notice(SessionAuthority.Identity who, JsonNode body, UUID updating) {
        var user = institution.member(who);
        user.admin();
        UUID id = updating == null ? UUID.randomUUID() : updating;
        String title = field(body, "title", 180, true);
        ObjectNode description = data.json.createObjectNode();
        for (String k : List.of("purpose", "criteria", "modalities", "commitments"))
            description.put(k, field(body, k, 2000, true));
        description.set("areas", data.json.valueToTree(data.areas(body)));
        require(body.path("open").isBoolean(), "Informe a situação do edital");
        if (updating == null)
            data.db.update("INSERT INTO admission_notices(id,title,description,open,issuer) VALUES(?,?,?,?,?)", id,
                title, description.toString(), body.path("open").asBoolean(), user.id());
        else if (data.db.update("UPDATE admission_notices SET title=?,description=?,open=?,issuer=? WHERE id=?",
                     title, description.toString(), body.path("open").asBoolean(), user.id(), id)
            == 0)
            throw new ResponseStatusException(NOT_FOUND);
        institution.audit(user.id(), "NOTICE_UPDATED", id.toString());
        return Map.of("id", id, "authorId", "imperivm");
    }
    private ObjectNode candidate(Institution.Member m, JsonNode body, boolean exam) {
        m.civis();
        var form = data.json.createObjectNode();
        String name = field(body, "name", 100, true), key = Institution.key(name);
        require(key.length() >= 3, "Nome editorial muito curto");
        conflict(!Set.of("arthur", "arthursandes", "imperivm", "imperium", "imperiumbitcoin", "imperivmbitcoin",
                         "imperiobitcoin", "imperator")
                     .contains(key.replace(" ", "")),
            "Nome institucional reservado");
        form.put("username", m.username());
        form.put("name", name);
        form.put("bio", field(body, "bio", 3000, true));
        for (String k : List.of("experience", "portfolio")) form.put(k, field(body, k, 500, false));
        String pay = field(body, "payment", 16, true);
        require(Set.of("BTC", "FIAT", "BOTH", "LATER").contains(pay), "Preferência inválida");
        form.put("payment", pay);
        if (pay.equals("BTC") || pay.equals("BOTH")) {
            String address = field(body, "btc", 90, true);
            require(address.matches("(?:tb1|bcrt1)[a-z0-9]{11,84}"),
                "Use endereço público demonstrativo de testnet ou regtest");
            form.put("btc", address);
        }
        if (pay.equals("FIAT") || pay.equals("BOTH")) {
            String mode = field(body, "fiat", 10, true);
            require(Set.of("PIX-DEMO", "CONTA-DEMO").contains(mode), "Use uma identificação fictícia");
            form.put("fiat", mode);
        }
        require(body.path("commitment").asBoolean(false), "Aceite os compromissos editoriais");
        form.put("commitment", true);
        if (exam)
            for (String k : List.of("specialty", "sources", "opinion", "sample"))
                form.put(k, field(body, k, 12000, true));
        // A reserva usa a mesma chave única durante a candidatura e depois da admissão.
        String author = "autor-" + UUID.randomUUID();
        var existing = data.rows("SELECT name_key,admitted FROM author_profiles WHERE account_id=?", m.id());
        if (existing.isEmpty())
            data.db.update(
                "INSERT INTO author_profiles(id,name_key,public_name,account_id,biography) VALUES(?,?,?,?,?)",
                author, key, name, m.id(), form.path("bio").asString());
        else {
            conflict(existing.get(0).path("name_key").asString().equals(key),
                "Utilize o nome editorial já vinculado à conta");
        }
        return form;
    }
    Object apply(SessionAuthority.Identity who, JsonNode body) {
        var m = institution.member(who);
        UUID notice = id(body, "noticeId");
        var edict = data.one("SELECT open,description FROM admission_notices WHERE id=? FOR UPDATE", notice);
        conflict(edict.path("open").asBoolean(), "Edital encerrado");
        var areas = data.areas(body);
        var offered = data.json.readTree(edict.path("description").asString()).path("areas");
        require(areas.stream().allMatch(a -> offered.valueStream().anyMatch(v -> v.asString().equals(a))),
            "Área fora do edital");
        var form = candidate(m, body, true);
        form.set("areas", data.json.valueToTree(areas));
        UUID id = UUID.randomUUID();
        data.db.update(
            "INSERT INTO admission_applications(id,account_id,notice_id,status,form) VALUES(?,?,?,'PENDING',?)",
            id, m.id(), notice, form.toString());
        data.event("ADMISSION_SUBMITTED", m.id(), id.toString());
        return Map.of("id", id, "status", "PENDING");
    }
    List<ObjectNode> applications(SessionAuthority.Identity who, boolean admin) {
        var m = institution.member(who);
        if (admin)
            m.admin();
        var rows = admin
            ? data.rows("SELECT * FROM admission_applications ORDER BY created_at DESC")
            : data.rows(
                  "SELECT * FROM admission_applications WHERE account_id=? ORDER BY created_at DESC", m.id());
        rows.forEach(a -> a.set("form", data.json.readTree(a.path("form").asString())));
        return rows;
    }
    private void grant(UUID actor, UUID account, List<String> areas) {
        conflict(
            data.db.update(
                "UPDATE editorial_credentials SET rank_name='CENTURIO' WHERE account_id=? AND rank_name='CIVIS'",
                account)
                == 1,
            "Conta já credenciada");
        replaceAreas(account, areas);
        data.db.update("UPDATE author_profiles SET admitted=TRUE WHERE account_id=?", account);
        data.db.update(
            "UPDATE admission_applications SET status='WITHDRAWN' WHERE account_id=? AND status='PENDING'",
            account);
        institution.audit(actor, "CREDENTIAL_GRANTED", account.toString());
        data.event("EDITORIAL_CREDENTIAL_GRANTED", account, account.toString());
    }
    private void replaceAreas(UUID account, List<String> areas) {
        data.db.update("DELETE FROM credential_areas WHERE account_id=?", account);
        for (String area : areas) data.db.update("INSERT INTO credential_areas VALUES(?,?)", account, area);
    }
    Object decide(SessionAuthority.Identity who, UUID id, String decision, JsonNode body) {
        var actor = institution.member(who);
        if (!decision.equals("WITHDRAWN"))
            actor.admin();
        var app = data.one("SELECT account_id,form,status FROM admission_applications WHERE id=?", id);
        UUID account = UUID.fromString(app.path("account_id").asString());
        if (decision.equals("WITHDRAWN") && !actor.id().equals(account))
            throw new ResponseStatusException(FORBIDDEN);
        data.one("SELECT account_id FROM editorial_credentials WHERE account_id=? FOR UPDATE", account);
        conflict(data.db.update(
                     "UPDATE admission_applications SET status=? WHERE id=? AND status='PENDING'", decision, id)
                == 1,
            "Candidatura já decidida");
        if (decision.equals("APPROVED")) {
            var requested = data.json.readTree(app.path("form").asString());
            var areas = body != null && body.has("areas") ? data.areas(body) : data.areas(requested);
            require(data.areas(requested).containsAll(areas), "Área fora da candidatura");
            grant(actor.id(), account, areas);
        } else
            data.db.update("""
            DELETE FROM author_profiles WHERE account_id=? AND admitted=FALSE AND id NOT IN('arthur','imperivm')
            AND NOT EXISTS(SELECT 1 FROM admission_applications WHERE account_id=? AND status='PENDING')
            """, account, account);
        institution.audit(actor.id(), decision, id.toString());
        if (!decision.equals("WITHDRAWN"))
            data.event("ADMISSION_" + decision, account, id.toString());
        return Map.of("status", decision);
    }
    Object invite(SessionAuthority.Identity who, JsonNode body) {
        var m = institution.member(who);
        m.admin();
        require(!body.has("rank") || "CENTURIO".equals(body.path("rank").asString()),
            "Credencial de convite inválida");
        int uses = body.path("uses").asInt(1), days = body.path("days").asInt(7);
        require(uses >= 1 && uses <= 100 && days >= 1 && days <= 90, "Limites do convite inválidos");
        var areas = data.areas(body);
        byte[] entropy = new byte[32];
        RANDOM.nextBytes(entropy);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        UUID id = UUID.randomUUID();
        data.db.update("INSERT INTO editorial_invites(id,code_hash,issuer,expires_at,remaining,max_uses,areas) "
                       + "VALUES(?,?,?,?,?,?,?)",
            id, hash(code), m.id(), OffsetDateTime.now().plusDays(days), uses, uses, String.join(",", areas));
        institution.audit(m.id(), "INVITE_CREATED", id.toString());
        return Map.of("id", id, "code", code);
    }
    private static byte[] hash(String code) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
    Object redeem(SessionAuthority.Identity who, JsonNode body) {
        var m = institution.member(who);
        m.civis();
        byte[] hash = hash(field(body, "code", 80, true));
        conflict(data.db.update("""
            UPDATE editorial_invites SET remaining=remaining-1 WHERE code_hash=? AND revoked=FALSE
             AND expires_at>CURRENT_TIMESTAMP AND remaining>0
            """, hash) == 1, "Convite indisponível");
        var invite = data.one("SELECT id,issuer,areas FROM editorial_invites WHERE code_hash=?", hash);
        var form = candidate(m, body, false);
        data.db.update(
            "INSERT INTO invite_redemptions VALUES(?,?,?)", invite.path("id").asString(), m.id(), form.toString());
        grant(UUID.fromString(invite.path("issuer").asString()), m.id(),
            Arrays.asList(invite.path("areas").asString().split(",")));
        institution.audit(m.id(), "INVITE_REDEEMED", invite.path("id").asString());
        return Map.of("rank", "CENTURIO");
    }
    Object manage(SessionAuthority.Identity who, String kind, UUID id, JsonNode body) {
        var m = institution.member(who);
        m.admin();
        if (kind.equals("INVITE_REVOKED"))
            conflict(
                data.db.update("UPDATE editorial_invites SET revoked=TRUE WHERE id=? AND revoked=FALSE", id) == 1,
                "Convite indisponível");
        else {
            String rank = data.one("SELECT rank_name FROM editorial_credentials WHERE account_id=? FOR UPDATE", id)
                              .path("rank_name")
                              .asString();
            conflict(rank.equals("CENTURIO"), "Operação exclusiva para credenciais Centurio");
            if (kind.equals("CREDENTIAL_AREAS"))
                replaceAreas(id, data.areas(body));
            else {
                data.db.update("UPDATE editorial_credentials SET rank_name='CIVIS' WHERE account_id=?", id);
                replaceAreas(id, List.of());
                data.event("EDITORIAL_CREDENTIAL_REVOKED", id, id.toString());
            }
        }
        institution.audit(m.id(), kind, id.toString());
        return Map.of("id", id);
    }
}
