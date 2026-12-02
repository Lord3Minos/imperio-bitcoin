package br.com.imperiobitcoin.editorial;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.*;
import java.nio.file.*;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

class PersistenceTest {
    @Test void restartAndReplay(@TempDir Path dir) throws Exception {
        var app=new SpringApplication(ImperioApplication.class);
        app.setWebApplicationType(WebApplicationType.NONE);
        String storage="--spring.datasource.url=jdbc:h2:file:"+dir.resolve("editorial");
        var founder=new SessionAuthority.Identity(UUID.randomUUID(),"arthur_sandes",true);
        String slug;
        try(var ctx=app.run(storage,"--imperio.workers=false")) {
            var p=ctx.getBean(Publications.class);var data=ctx.getBean(EditorialData.class);
            var draft=data.json.createObjectNode().put("title","Teste persistente").put("excerpt","Resumo").put("area","bitcoin")
                .put("category","noticias").put("markdown","## Documento").put("authorId","imperivm");
            draft.putArray("tags").add("Permanência");
            var article=p.save(founder,null,draft);slug=article.path("slug").asString();p.transition(founder,article.path("id").asString(),true);
            p.transition(founder,"p014",false);
        }
        try(var ctx=app.run(storage,"--imperio.workers=false","--imperio.catalog="+dir.resolve("acervo-ausente.json"))) {
            var p=ctx.getBean(Publications.class);var data=ctx.getBean(EditorialData.class);
            assertEquals("## Documento",p.bySlug(slug).path("markdown").asString());
            assertEquals(5,p.publicPosts().size());
            assertFalse(p.publicPosts().stream().anyMatch(post->post.path("id").asString().equals("p014")));
            assertEquals(1,data.db.queryForObject("SELECT COUNT(*) FROM editorial_outbox WHERE delivered=FALSE",Integer.class));
            var binding=ctx.getBean(AuthorBinding.class);
            assertEquals(founder.id(),binding.resolve("arthur","imperio-chave-local").accountId());
            assertEquals(founder.id(),binding.resolve("imperivm","imperio-chave-local").accountId());
        }
    }
}
