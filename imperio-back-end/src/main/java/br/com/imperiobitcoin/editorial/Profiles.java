package br.com.imperiobitcoin.editorial;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
class Profiles {
    private final JdbcTemplate db;
    private final EditorialCatalog catalog;
    private final EditorialTraffic traffic;

    Profiles(JdbcTemplate db, EditorialCatalog catalog, EditorialTraffic traffic) {
        this.db = db;
        this.catalog = catalog;
        this.traffic = traffic;
    }

    Profile metadata(EditorialClients.Identity account) {
        UUID id = account.id();
        return db.query("SELECT name, bio, photo IS NOT NULL AS has_photo FROM profiles WHERE account_id = ?",
                (rs, row) -> new Profile(id, account.username(), rs.getString("name"), rs.getString("bio"),
                        rs.getBoolean("has_photo") ? "/api/perfis/" + id + "/foto" : null), id)
                .stream().findFirst().orElse(new Profile(id, account.username(), account.username(), "", null));
    }

    Map<UUID, Profile> publicProfiles() {
        var result = new HashMap<UUID, Profile>();
        db.query("""
                SELECT a.account_id, a.username, COALESCE(p.name, a.username) AS display_name,
                       p.photo IS NOT NULL AS has_photo
                FROM editorial_accounts a LEFT JOIN profiles p ON p.account_id = a.account_id
                """, rs -> {
            UUID id = rs.getObject("account_id", UUID.class);
            result.put(id, new Profile(id, rs.getString("username"), rs.getString("display_name"), "",
                    rs.getBoolean("has_photo") ? "/api/perfis/" + id + "/foto" : null));
        });
        return result;
    }

    ProfilePage page(EditorialClients.Identity account) {
        List<JsonNode> posts = new ArrayList<>();
        for (var post : catalog.list().path("posts")) {
            if (account.id().toString().equals(post.path("authorAccountId").asString(""))) posts.add(post);
        }
        var totals = traffic.views(posts.stream().map(post -> post.path("slug").asString()).toList());
        var publications = posts.stream()
                .map(post -> new Publication(post, totals.getOrDefault(post.path("slug").asString(), 0L))).toList();
        long total = publications.stream().mapToLong(Publication::views).sum();
        return new ProfilePage(metadata(account), publications, traffic.links(account.id()), total);
    }

    Profile update(EditorialClients.Identity account, Edit edit) {
        String name = edit.name() == null ? "" : edit.name().strip();
        String bio = edit.bio() == null ? "" : edit.bio().strip();
        if (name.isEmpty() || name.length() > 80 || bio.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um nome de até 80 caracteres e uma bio de até 500");
        }
        ensureProfile(account);
        db.update("UPDATE profiles SET name = ?, bio = ? WHERE account_id = ?", name, bio, account.id());
        return metadata(account);
    }

    Profile savePhoto(EditorialClients.Identity account, MultipartFile file) {
        byte[] photo = EditorialImages.read(file, 1200, true).content();
        ensureProfile(account);
        db.update("UPDATE profiles SET photo = ? WHERE account_id = ?", photo, account.id());
        return metadata(account);
    }

    byte[] photo(UUID id) {
        return db.query("SELECT photo FROM profiles WHERE account_id = ? AND photo IS NOT NULL",
                (rs, row) -> rs.getBytes("photo"), id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Foto não encontrada"));
    }

    private void ensureProfile(EditorialClients.Identity account) {
        try {
            db.update("INSERT INTO profiles (account_id, name, bio) VALUES (?, ?, '')", account.id(), account.username());
        } catch (DuplicateKeyException ignored) {
            // O perfil já existe e pode ser atualizado pela conta proprietária.
        }
    }

    record Edit(String name, String bio) {}
    record Profile(UUID id, String username, String name, String bio, String avatar) {}
    record Publication(JsonNode post, long views) {}
    record ProfilePage(Profile profile, List<Publication> posts, List<EditorialTraffic.Link> shares, long totalViews) {}
}
