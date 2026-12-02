package br.com.imperiobitcoin.editorial;

import static org.junit.jupiter.api.Assertions.*;

import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.boot.*;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.node.ObjectNode;

class CuriaTest {
    ConfigurableApplicationContext ctx;
    Admission admission;
    EditorialData data;
    Institution institution;
    SessionAuthority.Identity founder, joao;
    @BeforeEach
    void start() {
        var app = new SpringApplication(ImperioApplication.class);
        app.setWebApplicationType(WebApplicationType.NONE);
        ctx = app.run("--spring.datasource.url=jdbc:h2:mem:" + UUID.randomUUID(), "--spring.main.banner-mode=off",
            "--imperio.workers=false");
        admission = ctx.getBean(Admission.class);
        data = ctx.getBean(EditorialData.class);
        institution = ctx.getBean(Institution.class);
        founder = new SessionAuthority.Identity(UUID.randomUUID(), "arthur_sandes", true);
        joao = user("joaozinho33");
        institution.member(founder);
    }
    @AfterEach
    void close() {
        ctx.close();
    }
    SessionAuthority.Identity user(String name) {
        return new SessionAuthority.Identity(UUID.randomUUID(), name, false);
    }
    ObjectNode form(String name) {
        var f = data.json.createObjectNode();
        for (String k : List.of("bio", "specialty", "sources", "opinion", "sample"))
            f.put(k, "Texto de avaliação");
        f.put("name", name)
            .put("payment", "LATER")
            .put("commitment", true)
            .put("noticeId", "00000000-0000-4000-8000-000000000001");
        f.putArray("areas").add("bitcoin");
        return f;
    }
    @Test
    void examAndPrivileges() {
        assertEquals("CIVIS", institution.member(joao).rank());
        assertThrows(ResponseStatusException.class, () -> admission.invite(joao, form("Teste")));
        assertThrows(ResponseStatusException.class, () -> admission.apply(joao, form("ARTHUR_SANDES")));
        var f = form("Joãozinho33");
        f.put("rank", "IMPERATOR");
        var id = data.json.valueToTree(admission.apply(joao, f)).path("id").asString();
        assertThrows(org.springframework.dao.DuplicateKeyException.class, () -> admission.apply(joao, f));
        assertEquals(1, admission.applications(founder, true).size());
        admission.decide(founder, UUID.fromString(id), "APPROVED", null);
        assertEquals("CENTURIO", institution.member(joao).rank());
        assertThrows(ResponseStatusException.class, () -> admission.applications(joao, true));
        var second = user("civis2");
        var rejected = data.json.valueToTree(admission.apply(second, form("Outro Autor"))).path("id").asString();
        admission.decide(founder, UUID.fromString(rejected), "REJECTED", null);
        assertEquals("REJECTED", admission.applications(second, false).get(0).path("status").asString());
        admission.manage(founder, "CREDENTIAL_REVOKED", joao.id(), null);
        assertEquals("CIVIS", institution.member(joao).rank());
    }
    @Test
    void publishAndRecover(@org.junit.jupiter.api.io.TempDir java.nio.file.Path dir) throws Exception {
        var articles = ctx.getBean(Publications.class);
        assertEquals("arthur", articles.bySlug("celular-velho-cold-wallet").path("authorId").asString());
        assertEquals("p014", articles.bySlug("celular-velho-cold-wallet").path("id").asString());
        assertTrue(articles.bySlug("btc-rompe-resistencia-e-mercado-reage").path("_missing").asBoolean());
        var invited = data.json.valueToTree(admission.invite(founder, form("Convite")));
        admission.redeem(joao, form("Joãozinho").put("code", invited.path("code").asString()));
        var body = data.json.createObjectNode()
                       .put("title", "Caderno diário")
                       .put("excerpt", "Resumo")
                       .put("markdown", "## Texto")
                       .put("category", "noticias")
                       .put("area", "bitcoin");
        body.putArray("tags").add("TagNova").add("tagnova");
        var draft = articles.save(joao, null, body);
        String id = draft.path("id").asString(), slug = draft.path("slug").asString();
        assertThrows(ResponseStatusException.class, () -> articles.bySlug(slug));
        assertFalse(articles.publicTags().contains("TagNova"));
        assertThrows(ResponseStatusException.class, () -> articles.get(founder, id));
        assertThrows(
            ResponseStatusException.class, () -> articles.save(joao, null, body.put("authorId", "imperivm")));
        for (String author : List.of("arthur", "imperivm")) {
            var official = articles.save(founder, null, body.put("authorId", author));
            assertEquals(author,
                articles.transition(founder, official.path("id").asString(), true).path("authorId").asString());
        }
        body.remove("authorId");
        body.put("version", 1).put("markdown", "## Versão final");
        assertEquals(2, articles.save(joao, id, body).path("version").asInt());
        assertThrows(ResponseStatusException.class, () -> articles.save(joao, id, body));
        articles.transition(joao, id, true);
        assertEquals(1, articles.bySlug(slug).path("tags").size());
        assertTrue(articles.publicTags().contains("TagNova"));
        var path = dir.resolve("publications");
        java.nio.file.Files.writeString(path, "bloqueio descartável");
        var export = new DocumentExport(path.toString(), data, articles);
        assertThrows(java.io.IOException.class, () -> export.reconcile(false));
        assertTrue(data.db.queryForObject("SELECT dirty FROM export_queue", Boolean.class));
        java.nio.file.Files.delete(path);
        export.reconcile(false);
        var md = path.resolve("posts/noticias/" + slug + ".md");
        assertTrue(java.nio.file.Files.readString(md).contains("## Versão final"));
        assertTrue(java.nio.file.Files.exists(path.resolve("posts.json")));
        articles.transition(joao, id, false);
        export.reconcile(false);
        assertThrows(ResponseStatusException.class, () -> articles.bySlug(slug));
        assertFalse(java.nio.file.Files.exists(md));
    }
    @Test
    void invalidInvites() {
        for (boolean expired : List.of(true, false)) {
            var invite = data.json.valueToTree(admission.invite(founder, form("Convite")));
            var id = UUID.fromString(invite.path("id").asString());
            if (expired)
                data.db.update(
                    "UPDATE editorial_invites SET expires_at=DATEADD('DAY',-1,CURRENT_TIMESTAMP) WHERE id=?", id);
            else
                admission.manage(founder, "INVITE_REVOKED", id, null);
            assertEquals(409,
                assertThrows(ResponseStatusException.class,
                    () -> admission.redeem(joao, form("Candidato").put("code", invite.path("code").asString())))
                    .getStatusCode()
                    .value());
        }
    }
    @Test
    void twoTransactionsCompeteForLastUse() throws Exception {
        var invite = data.json.valueToTree(admission.invite(founder, form("Convidado")));
        var barrier = new CyclicBarrier(2);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var futures = new ArrayList<Future<Integer>>();
            for (var account : List.of(joao, user("segundo"))) {
                institution.member(account);
                futures.add(pool.submit(() -> {
                    barrier.await(5, TimeUnit.SECONDS);
                    try {
                        admission.redeem(
                            account, form(account.username()).put("code", invite.path("code").asString()));
                        return 200;
                    } catch (ResponseStatusException ex) {
                        return ex.getStatusCode().value();
                    }
                }));
            }
            var results = new ArrayList<Integer>();
            for (var f : futures) results.add(f.get(10, TimeUnit.SECONDS));
            Collections.sort(results);
            assertEquals(List.of(200, 409), results);
            assertEquals(1,
                data.db.queryForObject(
                    "SELECT COUNT(*) FROM editorial_credentials WHERE rank_name='CENTURIO'", Integer.class));
            assertEquals(0, data.db.queryForObject("SELECT remaining FROM editorial_invites", Integer.class));
        } finally {
            pool.shutdownNow();
        }
    }
    @Test
    void concurrentMediaUploadsCannotOverrunQuota() throws Exception {
        var builder = org.springframework.web.client.RestClient.builder().baseUrl("http://cadastro.test");
        var remote = org.springframework.test.web.client.MockRestServiceServer.bindTo(builder).build();
        org.springframework.test.util.ReflectionTestUtils.setField(ctx.getBean(SessionAuthority.class), "cadastro", builder.build());
        remote.expect(org.springframework.test.web.client.ExpectedCount.times(3), request ->
            assertEquals("http://cadastro.test/internal/sessao", request.getURI().toString()))
            .andRespond(org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess(
                "{\"id\":\"" + founder.id() + "\",\"username\":\"fixture\",\"founder\":true}",
                org.springframework.http.MediaType.APPLICATION_JSON));
        var png = Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY1sAAAAASUVORK5CYII=");
        var file = new org.springframework.mock.web.MockMultipartFile("file", "imagem.png", "image/png", png);
        var media = ctx.getBean(MediaController.class);
        var initial = media.upload("Bearer test", file);
        var quota = 100L * 1024 * 1024;
        data.db.update("UPDATE editorial_media SET size_bytes=? WHERE id=?", quota - (int) initial.get("size"), initial.get("id"));
        var barrier = new CyclicBarrier(2);
        var pool = Executors.newFixedThreadPool(2);
        try {
            Callable<Integer> upload = () -> {
                barrier.await(5, TimeUnit.SECONDS);
                try {
                    media.upload("Bearer test", file);
                    return 200;
                } catch (ResponseStatusException ex) {
                    return ex.getStatusCode().value();
                }
            };
            var first = pool.submit(upload);
            var second = pool.submit(upload);
            assertEquals(Set.of(200, 409), Set.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS)));
            assertEquals(quota, data.db.queryForObject("SELECT SUM(size_bytes) FROM editorial_media", Long.class));
            remote.verify();
        } finally {
            pool.shutdownNow();
        }
    }
}
