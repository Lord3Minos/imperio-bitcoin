package br.com.imperiobitcoin.editorial;

import org.junit.jupiter.api.*;
import org.springframework.boot.*;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.node.ObjectNode;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

class CuriaTest {
    ConfigurableApplicationContext ctx;
    Admission admission;
    EditorialData data;
    Institution institution;
    SessionAuthority.Identity founder,joao;
    @BeforeEach void start() {
        var app=new SpringApplication(ImperioApplication.class);
        app.setWebApplicationType(WebApplicationType.NONE);
        ctx=app.run("--spring.datasource.url=jdbc:h2:mem:"+UUID.randomUUID(),"--spring.main.banner-mode=off","--imperio.workers=false");
        admission=ctx.getBean(Admission.class);data=ctx.getBean(EditorialData.class);institution=ctx.getBean(Institution.class);
        founder=new SessionAuthority.Identity(UUID.randomUUID(),"arthur_sandes",true);
        joao=user("joaozinho33"); institution.member(founder);
    }
    @AfterEach void close(){ctx.close();}
    SessionAuthority.Identity user(String name){return new SessionAuthority.Identity(UUID.randomUUID(),name,false);}
    ObjectNode form(String name) {
        var f=data.json.createObjectNode();
        for(String k:List.of("bio","specialty","sources","opinion","sample"))f.put(k,"Texto de avaliação");
        f.put("name",name).put("payment","LATER").put("commitment",true).put("noticeId","00000000-0000-4000-8000-000000000001");
        f.putArray("areas").add("bitcoin");return f;
    }
    @Test void examAndPrivileges() {
        assertEquals("CIVIS",institution.member(joao).rank());
        assertThrows(ResponseStatusException.class,()->admission.invite(joao,form("Teste")));
        assertThrows(ResponseStatusException.class,()->admission.apply(joao,form("ARTHUR_SANDES")));
        var f=form("Joãozinho33");f.put("rank","IMPERATOR");
        var id=data.json.valueToTree(admission.apply(joao,f)).path("id").asString();
        assertThrows(org.springframework.dao.DuplicateKeyException.class,()->admission.apply(joao,f));
        assertEquals(1,admission.applications(founder,true).size());
        admission.decide(founder,UUID.fromString(id),"APPROVED",null);
        assertEquals("CENTURIO",institution.member(joao).rank());
        assertThrows(ResponseStatusException.class,()->admission.applications(joao,true));
        var second=user("civis2");var rejected=data.json.valueToTree(admission.apply(second,form("Outro Autor"))).path("id").asString();
        admission.decide(founder,UUID.fromString(rejected),"REJECTED",null);
        assertEquals("REJECTED",admission.applications(second,false).get(0).path("status").asString());
        admission.manage(founder,"CREDENTIAL_REVOKED",joao.id(),null);
        assertEquals("CIVIS",institution.member(joao).rank());
    }
    @Test void twoTransactionsCompeteForLastUse() throws Exception {
        var invite=data.json.valueToTree(admission.invite(founder,form("Convidado")));
        var barrier=new CyclicBarrier(2);var pool=Executors.newFixedThreadPool(2);
        try {
            var futures=new ArrayList<Future<Integer>>();
            for(var account:List.of(joao,user("segundo"))) {
                institution.member(account);
                futures.add(pool.submit(()->{
                    barrier.await(5,TimeUnit.SECONDS);
                    try { admission.redeem(account,form(account.username()).put("code",invite.path("code").asString()));return 200; }
                    catch(ResponseStatusException ex){return ex.getStatusCode().value();}
                }));
            }
            var results=new ArrayList<Integer>();
            for(var f:futures)results.add(f.get(10,TimeUnit.SECONDS));
            Collections.sort(results);assertEquals(List.of(200,409),results);
            assertEquals(1,data.db.queryForObject("SELECT COUNT(*) FROM editorial_credentials WHERE rank_name='CENTURIO'",Integer.class));
            assertEquals(0,data.db.queryForObject("SELECT remaining FROM editorial_invites",Integer.class));
        } finally {pool.shutdownNow();}
    }
}
