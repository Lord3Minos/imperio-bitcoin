package br.com.imperiobitcoin.editorial;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;

@RestController
class FeedController {
    private final EditorialCatalog catalog;
    private final EditorialTraffic traffic;
    private final Profiles profiles;

    FeedController(EditorialCatalog catalog, EditorialTraffic traffic, Profiles profiles) {
        this.catalog = catalog;
        this.traffic = traffic;
        this.profiles = profiles;
    }

    @GetMapping("/api/feed")
    List<Item> feed(@RequestParam(required = false) UUID autor) {
        var people = profiles.publicProfiles();
        var news = new HashMap<String, Item>();
        var items = new ArrayList<Item>();
        for (var post : catalog.list().path("posts")) {
            if (!"noticias".equals(post.path("category").asString())) continue;
            UUID authorId = EditorialTraffic.author(post);
            var author = people.get(authorId);
            var item = new Item(post, author, author, null, date(post.path("publishedAt").asString("")));
            news.put(post.path("slug").asString(), item);
            if (autor == null || autor.equals(authorId)) items.add(item);
        }

        var links = autor == null ? traffic.links() : traffic.links(autor);
        for (var link : links) {
            var original = news.get(link.slug());
            if (original == null) continue;
            if (link.parentId() == null && link.ownerId().equals(EditorialTraffic.author(original.post()))) continue;
            var sharer = people.get(link.ownerId());
            if (sharer == null) continue;
            items.add(new Item(original.post(), original.author(), sharer, link.id(), link.sharedAt()));
        }

        items.sort(Comparator.comparing(Item::sortingDate, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(item -> item.post().path("slug").asString()));
        return items;
    }

    private static OffsetDateTime date(String value) {
        try {
            return OffsetDateTime.parse(value);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    record Item(JsonNode post, Profiles.Profile author, Profiles.Profile actor, UUID shareId, OffsetDateTime date) {
        OffsetDateTime sortingDate() {
            return date == null ? FeedController.date(post.path("publishedAt").asString("")) : date;
        }
    }
}
