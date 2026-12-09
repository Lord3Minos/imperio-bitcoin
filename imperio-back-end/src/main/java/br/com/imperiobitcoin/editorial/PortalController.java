package br.com.imperiobitcoin.editorial;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Set;
import java.util.UUID;

@RestController
class PortalController {
    private static final Set<String> ACCOUNT_ACTIONS = Set.of("cadastro", "login", "migracao");
    private final EditorialClients clients;
    private final EditorialAccounts accounts;
    private final EditorialTraffic traffic;
    private final JsonMapper json;

    PortalController(EditorialClients clients, EditorialAccounts accounts, EditorialTraffic traffic, JsonMapper json) {
        this.clients = clients;
        this.accounts = accounts;
        this.traffic = traffic;
        this.json = json;
    }

    @PostMapping("/api/auth/{action:cadastro|desafio|login|migracao|logout}")
    ResponseEntity<byte[]> auth(@PathVariable String action,
                                @RequestHeader(value = "Authorization", required = false) String authorization,
                                @RequestBody(required = false) JsonNode body) {
        var response = clients.proxy(HttpMethod.POST, "/api/auth/" + action, authorization, body);
        if (response.getStatusCode().is2xxSuccessful() && ACCOUNT_ACTIONS.contains(action)) {
            var identity = json.treeToValue(json.readTree(response.getBody()).path("account"), EditorialClients.Identity.class);
            accounts.remember(identity);
        }
        return response;
    }

    @PostMapping("/api/compartilhamentos")
    ResponseEntity<byte[]> createShare(@RequestHeader(value = "Authorization", required = false) String authorization,
                                       @RequestBody JsonNode body) {
        var owner = accounts.authenticate(authorization);
        var response = clients.proxy(HttpMethod.POST, "/api/compartilhamentos", authorization, body);
        if (response.getStatusCode().is2xxSuccessful()) {
            var share = json.readValue(response.getBody(), EditorialTraffic.Share.class);
            traffic.shared(owner.id(), share);
        }
        return response;
    }

    @GetMapping("/api/compartilhamentos/{id}")
    EditorialTraffic.Link share(@PathVariable UUID id) {
        var link = traffic.link(id);
        if (link == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Perfil do compartilhador ainda indisponível");
        return link;
    }

    @PostMapping("/api/compartilhamentos/{id}/views")
    ResponseEntity<byte[]> shareView(@PathVariable UUID id, @RequestBody JsonNode body) {
        var response = clients.proxy(HttpMethod.POST, "/api/compartilhamentos/" + id + "/views", null, body);
        if (response.getStatusCode().is2xxSuccessful()) {
            boolean counted = json.readTree(response.getBody()).path("counted").asBoolean(false);
            traffic.tracked(id, body.path("slug").asString(), UUID.fromString(body.path("visitorId").asString()), counted);
        }
        return response;
    }

    @GetMapping("/api/compartilhamentos/meus")
    ResponseEntity<byte[]> myShares(@RequestHeader(value = "Authorization", required = false) String authorization) {
        var owner = accounts.authenticate(authorization);
        var response = clients.proxy(HttpMethod.GET, "/api/compartilhamentos/meus", authorization, null);
        if (response.getStatusCode().is2xxSuccessful()) {
            var shares = new ArrayList<EditorialTraffic.Share>();
            for (var share : json.readTree(response.getBody())) {
                shares.add(json.treeToValue(share, EditorialTraffic.Share.class));
            }
            traffic.rememberShares(owner.id(), shares);
        }
        return response;
    }

    @GetMapping("/api/notificacoes")
    ResponseEntity<byte[]> inbox(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return clients.proxy(HttpMethod.GET, "/api/notificacoes", authorization, null);
    }

    @PatchMapping("/api/notificacoes/{id}/lida")
    ResponseEntity<byte[]> markRead(@PathVariable UUID id,
                                    @RequestHeader(value = "Authorization", required = false) String authorization) {
        return clients.proxy(HttpMethod.PATCH, "/api/notificacoes/" + id + "/lida", authorization, null);
    }
}
