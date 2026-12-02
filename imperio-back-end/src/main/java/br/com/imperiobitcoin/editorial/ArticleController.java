package br.com.imperiobitcoin.editorial;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/editorial/articles")
class ArticleController {
    private final SessionAuthority sessions;
    private final Publications articles;
    ArticleController(SessionAuthority sessions, Publications articles) {
        this.sessions = sessions;
        this.articles = articles;
    }
    @PostMapping
    Object create(
        @RequestHeader(value = "Authorization", required = false) String token, @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return articles.save(who, null, body);
    }
    @GetMapping("/me")
    Object mine(@RequestHeader(value = "Authorization", required = false) String token) {
        var who = sessions.verify(token);
        return articles.mine(who);
    }
    @GetMapping("/{id}")
    Object get(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id) {
        var who = sessions.verify(token);
        return articles.get(who, id);
    }
    @PutMapping("/{id}")
    Object edit(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id,
        @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return articles.save(who, id, body);
    }
    @PostMapping("/{id}/publish")
    Object publish(
        @RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id) {
        var who = sessions.verify(token);
        return articles.transition(who, id, true);
    }
    @PostMapping("/{id}/archive")
    Object archive(
        @RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id) {
        var who = sessions.verify(token);
        return articles.transition(who, id, false);
    }
    @GetMapping("/{id}/revision")
    Object review(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id) {
        return articles.review(sessions.verify(token), id);
    }
    @PutMapping("/{id}/revision")
    Object saveReview(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id,
        @RequestBody JsonNode body) {
        return articles.saveReview(sessions.verify(token), id, body);
    }
    @PostMapping("/{id}/revision/publish")
    Object publishReview(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id,
        @RequestBody JsonNode body) {
        return articles.publishReview(sessions.verify(token), id, body);
    }
    @GetMapping("/{id}/history")
    Object history(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable String id) {
        return articles.history(sessions.verify(token), id);
    }
}
