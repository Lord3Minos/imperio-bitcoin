package br.com.imperiobitcoin.compartilhamento;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.http.MediaType;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.test.web.client.RequestMatcher;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class ScarTest {
    private static RequestMatcher uri(String expected) {
        return request -> assertEquals(expected, request.getURI().toString());
    }

    @Test void historicalRootCountersAndDynamicBinding() {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";DB_CLOSE_DELAY=-1");
        new ResourceDatabasePopulator(new ClassPathResource("schema.sql")).execute(ds);
        var db=new JdbcTemplate(ds);var scar=new ShareService(db);
        String slug="noticia";UUID author=UUID.randomUUID(),reader=UUID.randomUUID(),visitor=UUID.randomUUID(),old=UUID.randomUUID();
        db.update("INSERT INTO shares(id,post_slug,owner_id) VALUES(?,?,?)",old,slug,reader);
        var remote=new ServicosRemotos("http://editorial.test","http://cadastro.test","http://avisos.test","key","historico="+UUID.randomUUID());
        var builder=RestClient.builder().baseUrl("http://editorial.test");var mock=MockRestServiceServer.bindTo(builder).build();
        ReflectionTestUtils.setField(remote,"editorial",builder.build());
        mock.expect(uri("http://editorial.test/api/posts/noticia")).andRespond(withSuccess("{\"category\":\"noticias\",\"authorId\":\"historico\"}",MediaType.APPLICATION_JSON));
        mock.expect(uri("http://editorial.test/internal/editorial/authors/historico/account")).andExpect(request -> assertEquals("key", request.getHeaders().getFirst("X-Imperio-Internal")))
            .andRespond(withSuccess("{\"accountId\":\""+author+"\"}",MediaType.APPLICATION_JSON));
        assertEquals(author,remote.requireNewsAuthor(slug));mock.verify();
        var root=scar.create(author,slug,author,null);
        assertNull(root.parentId());assertEquals(root.id(),scar.ownedBy(reader).get(0).parentId());
        assertTrue(scar.recordView(old,slug,visitor));assertFalse(scar.recordView(old,slug,visitor));
        assertTrue(scar.recordView(root.id(),slug,visitor));
        var counted=scar.ownedBy(author).get(0);assertEquals(1,counted.views());assertEquals(2,counted.totalViews());
        assertEquals(2,scar.pendingEvents().size());
    }
}
