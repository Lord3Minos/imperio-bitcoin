package br.com.imperiobitcoin.notificacao;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.core.io.ClassPathResource;
import java.util.UUID;
import java.time.OffsetDateTime;
import static org.junit.jupiter.api.Assertions.*;

class EditorialNotificationTest {
    @Test void separateEventsAndIdempotentReceipt(){
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";DB_CLOSE_DELAY=-1");
        var migration=new ResourceDatabasePopulator(new ClassPathResource("schema.sql"));
        migration.execute(ds);migration.execute(ds);
        var db=new JdbcTemplate(ds);var notices=new NotificationController(db,"http://cadastro.test","key");
        var recipient=UUID.randomUUID();var time=OffsetDateTime.now();
        var e=new NotificationController.EditorialEvent(UUID.randomUUID(),"ARTICLE_PUBLISHED",recipient,"slug",time);
        assertThrows(org.springframework.web.server.ResponseStatusException.class,()->notices.editorial("invalid",e));
        notices.editorial("key",e);notices.editorial("key",e);
        notices.receive("key",new NotificationController.ViewEvent(UUID.randomUUID(),recipient,UUID.randomUUID(),"slug",time));
        assertEquals(2,db.queryForObject("SELECT COUNT(*) FROM notifications",Integer.class));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM notifications WHERE event_type='ARTICLE_PUBLISHED' AND share_id IS NULL",Integer.class));
    }
}
