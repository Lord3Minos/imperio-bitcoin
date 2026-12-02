package br.com.imperiobitcoin.editorial;

import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
class CatalogController {
    private final Publications articles;
    private final EditorialData data;
    CatalogController(Publications articles, EditorialData data) {
        this.articles = articles;
        this.data = data;
    }
    @GetMapping("/api/posts")
    Object list(@RequestParam(required = false) String category, @RequestParam(required = false) String tag) {
        return Map.of("posts",
            articles.publicPosts()
                .stream()
                .filter(p -> category == null || category.equals(p.path("category").asString()))
                .filter(p
                    -> tag == null
                        || p.path("tags").valueStream().anyMatch(
                            t -> Institution.key(t.asString()).equals(Institution.key(tag))))
                .toList());
    }
    @GetMapping("/api/posts/{slug}")
    Object find(@PathVariable String slug) {
        return articles.bySlug(slug);
    }
    @GetMapping("/api/editorial/authors")
    Object authors() {
        return Map.of("authors", articles.authors());
    }
    @GetMapping("/api/editorial/tags")
    Object tags() {
        return articles.publicTags();
    }
    @GetMapping("/api/editorial/categories")
    Object categories() {
        return data.rows("SELECT * FROM categories ORDER BY label");
    }
}
