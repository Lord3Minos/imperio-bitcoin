package br.com.imperiobitcoin.editorial;

import org.junit.jupiter.api.Test;
import org.springframework.boot.*;
import org.springframework.http.*;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.client.RestClient;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.test.web.client.RequestMatcher;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

class EditorialHttpTest {
    @Test void sessionContractAndHttpAuthorization() throws Exception {
        var app=new SpringApplication(ImperioApplication.class);
        app.setWebApplicationType(WebApplicationType.NONE);
        try(var ctx=app.run("--spring.datasource.url=jdbc:h2:mem:"+UUID.randomUUID(),"--imperio.workers=false","--spring.main.banner-mode=off")) {
            var auth=ctx.getBean(SessionAuthority.class);
            var client=RestClient.builder().baseUrl("http://cadastro.test");
            var remote=MockRestServiceServer.bindTo(client).build();
            ReflectionTestUtils.setField(auth,"cadastro",client.build());
            var mvc=MockMvcBuilders.standaloneSetup(ctx.getBean(AdmissionController.class),ctx.getBean(IdentityController.class),
                ctx.getBean(CatalogController.class),ctx.getBean(ArticleController.class),ctx.getBean(AuthorBinding.class))
                .setControllerAdvice(new ConflictHandler()).build();
            assertEquals(401,mvc.perform(get("/api/editorial/me")).andReturn().getResponse().getStatus());
            var id=UUID.randomUUID();String json="{\"id\":\""+id+"\",\"username\":\"arthur_sandes\",\"founder\":false}";
            RequestMatcher session = request -> assertEquals(
                "http://cadastro.test/internal/sessao", request.getURI().toString());
            remote.expect(session).andExpect(request -> {
                assertEquals("Bearer test", request.getHeaders().getFirst("Authorization"));
                assertEquals("imperio-chave-local", request.getHeaders().getFirst("X-Imperio-Internal"));
            }).andRespond(withSuccess(json,MediaType.APPLICATION_JSON));
            remote.expect(session).andRespond(withSuccess(json,MediaType.APPLICATION_JSON));
            remote.expect(session).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
            remote.expect(session).andRespond(withServiceUnavailable());
            var result=mvc.perform(get("/api/editorial/me").header("Authorization","Bearer test")).andReturn().getResponse();
            assertEquals(200,result.getStatus());assertTrue(result.getContentAsString().contains("CIVIS"));
            assertEquals(403,mvc.perform(get("/api/editorial/admin/applications").header("Authorization","Bearer test")).andReturn().getResponse().getStatus());
            assertEquals(401,mvc.perform(get("/api/editorial/me").header("Authorization","Bearer test")).andReturn().getResponse().getStatus());
            assertEquals(503,mvc.perform(get("/api/editorial/me").header("Authorization","Bearer test")).andReturn().getResponse().getStatus());
            assertEquals(200,mvc.perform(get("/api/posts/celular-velho-cold-wallet")).andReturn().getResponse().getStatus());
            assertEquals(403,mvc.perform(get("/internal/editorial/authors/arthur/account")).andReturn().getResponse().getStatus());
            remote.verify();
        }
    }
}
