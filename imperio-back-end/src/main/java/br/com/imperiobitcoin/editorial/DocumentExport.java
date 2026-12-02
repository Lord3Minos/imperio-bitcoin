package br.com.imperiobitcoin.editorial;

import java.io.*;
import java.nio.file.*;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.node.ObjectNode;

@Service
class DocumentExport {
    private final Path root;
    private final EditorialData data;
    private final Publications publications;
    DocumentExport(@Value("${imperio.publications}") Path root, EditorialData data, Publications publications) {
        this.root = root.toAbsolutePath().normalize();
        this.data = data;
        this.publications = publications;
    }
    void retry() {
        data.db.update("UPDATE export_queue SET dirty=TRUE WHERE singleton=1");
    }
    @Transactional(rollbackFor = Exception.class)
    public void reconcile(boolean force) throws IOException {
        if (!data.db.queryForObject("SELECT dirty FROM export_queue WHERE singleton=1 FOR UPDATE", Boolean.class)
            && !force)
            return;
        var published = publications.publicPosts();
        for (var row : data.rows("SELECT * FROM articles WHERE status IN ('PUBLISHED','ARCHIVED')")) {
            var post = publications.view(row, true);
            String slug = post.path("slug").asString(), category = post.path("category").asString();
            if (!slug.matches("[a-z0-9]+(?:-[a-z0-9]+)*")
                || !category.matches("noticias|analises|debates|mercado"))
                throw new IOException("Caminho editorial inválido");
            Path dir = root.resolve("posts").resolve(category);
            if (row.path("status").asString().equals("ARCHIVED") || row.path("missing").asBoolean()) {
                Files.deleteIfExists(dir.resolve(slug + ".md"));
                Files.deleteIfExists(dir.resolve(slug + ".json"));
                continue;
            }
            String body = post.path("markdown").asString();
            ObjectNode metadata = post.deepCopy();
            metadata.remove("markdown");
            metadata.remove("contentHtml");
            // Um objeto JSON em fluxo é um mapeamento YAML 1.2 válido.
            write(dir.resolve(slug + ".md"), "---\n" + metadata + "\n---\n\n" + body);
            write(dir.resolve(slug + ".json"), post.toString());
        }
        write(
            root.resolve("authors.json"), data.json.writeValueAsString(Map.of("authors", publications.authors())));
        write(root.resolve("posts.json"), data.json.writeValueAsString(Map.of("posts", published)));
        data.db.update("UPDATE export_queue SET dirty=FALSE WHERE singleton=1");
    }
    private void write(Path path, String text) throws IOException {
        Files.createDirectories(path.getParent());
        Path temporary = Files.createTempFile(path.getParent(), ".export-", ".tmp");
        try {
            Files.writeString(temporary, text);
            try {
                Files.move(temporary, path, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException ex) {
                Files.move(temporary, path, StandardCopyOption.REPLACE_EXISTING);
            }
        } finally {
            Files.deleteIfExists(temporary);
        }
    }
}
