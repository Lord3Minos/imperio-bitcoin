package br.com.imperiobitcoin.editorial;

import java.nio.file.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Component
@Order(1)
class HistoricalProfiles implements ApplicationRunner {
    private final JdbcTemplate db;
    private final JsonMapper json;
    private final Path catalog;
    HistoricalProfiles(JdbcTemplate db, JsonMapper json, @Value("${imperio.catalog}") String catalog) {
        this.db = db;
        this.json = json;
        this.catalog = EditorialPaths.resolve(catalog);
    }
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (db.queryForObject(
                "SELECT COUNT(*) FROM historical_imports WHERE name=?", Integer.class, "HistoricalProfiles")
            > 0)
            return;
        for (var profile :
            json.readTree(Files.readString(catalog.resolveSibling("authors.json"))).path("authors")) {
            String name = profile.path("name").asString(), id = profile.path("id").asString();
            db.update("""
                MERGE INTO author_profiles t USING (VALUES(CAST(? AS VARCHAR))) v(id) ON t.id=v.id
                WHEN NOT MATCHED THEN INSERT(id,name_key,public_name,biography,details) VALUES(v.id,?,?,?,?)
                """, id, Institution.key(name), name, profile.path("bio").asString(""),
                json.writeValueAsString(profile));
        }
        db.update("INSERT INTO historical_imports VALUES(?)", "HistoricalProfiles");
    }
}
