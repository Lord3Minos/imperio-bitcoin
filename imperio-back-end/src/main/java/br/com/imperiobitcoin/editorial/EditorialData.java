package br.com.imperiobitcoin.editorial;

import static org.springframework.http.HttpStatus.*;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@Component
class EditorialData {
    final JdbcTemplate db;
    final JsonMapper json;
    EditorialData(JdbcTemplate db, JsonMapper json) {
        this.db = db;
        this.json = json;
    }
    List<ObjectNode> rows(String sql, Object... args) {
        return db.query(sql, (rs, n) -> {
            ObjectNode row = json.createObjectNode();
            for (int i = 1; i <= rs.getMetaData().getColumnCount(); i++) {
                String key = rs.getMetaData().getColumnLabel(i).toLowerCase(Locale.ROOT);
                Object value = rs.getObject(i);
                if (value instanceof java.sql.Clob)
                    value = rs.getString(i);
                row.set(key, json.valueToTree(value));
            }
            return row;
        }, args);
    }
    ObjectNode one(String sql, Object... args) {
        return rows(sql, args).stream().findFirst().orElseThrow(
            () -> new ResponseStatusException(NOT_FOUND, "Registro indisponível"));
    }
    static void require(boolean ok, String message) {
        if (!ok)
            throw new ResponseStatusException(BAD_REQUEST, message);
    }
    static void conflict(boolean ok, String message) {
        if (!ok)
            throw new ResponseStatusException(CONFLICT, message);
    }
    static String field(JsonNode form, String key, int max, boolean required) {
        String value = form.path(key).asString("").strip();
        require(value.length() <= max && (!required || !value.isBlank()), "Campo inválido: " + key);
        return value;
    }
    static UUID id(JsonNode input, String key) {
        try {
            return UUID.fromString(input.path(key).asString(""));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(BAD_REQUEST, "Identificador inválido: " + key);
        }
    }
    List<String> areas(JsonNode body) {
        var values = body.path("areas");
        require(values.isArray() && !values.isEmpty() && values.size() <= 8, "Selecione as áreas de competência");
        var known = db.queryForList("SELECT id FROM competence_areas", String.class);
        var chosen = new LinkedHashSet<String>();
        for (var v : values) {
            require(known.contains(v.asString("")), "Área desconhecida");
            chosen.add(v.asString());
        }
        return List.copyOf(chosen);
    }
    void event(String type, UUID recipient, String subject) {
        db.update("INSERT INTO editorial_outbox(id,event_type,recipient,subject) VALUES(?,?,?,?)",
            UUID.randomUUID(), type, recipient, subject);
    }
}
