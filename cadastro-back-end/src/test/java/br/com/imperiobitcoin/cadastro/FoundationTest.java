package br.com.imperiobitcoin.cadastro;

import static org.junit.jupiter.api.Assertions.*;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.transaction.support.TransactionTemplate;
import org.web3j.crypto.*;
import org.web3j.utils.Numeric;

class FoundationTest {
    @Test
    void provisionAndAuthenticate() throws Exception {
        var ds = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1");
        new ResourceDatabasePopulator(new ClassPathResource("schema.sql")).execute(ds);
        var db = new JdbcTemplate(ds);
        var service = new FounderProvisioning(db, new TransactionTemplate(new DataSourceTransactionManager(ds)));
        var accounts = new Accounts(db, new JwtSessions(db));
        db.update("INSERT INTO accounts(id,username) VALUES(RANDOM_UUID(),'Arthur_Sandes')");
        assertThrows(IllegalStateException.class, () -> service.provision(p -> fail()));
        db.update("DELETE FROM accounts");
        var phrase = new AtomicReference<String>();
        var id = service.provision(phrase::set);
        assertEquals(id, service.provision(p -> fail()));
        assertTrue(MnemonicUtils.validateMnemonic(phrase.get()));
        assertEquals(12, phrase.get().split(" ").length);
        var pair = Bip32ECKeyPair.generateKeyPair(MnemonicUtils.generateSeed(phrase.get(), ""));
        var challenge = accounts.challenge(" ARTHUR_SANDES ");
        var login = accounts.login("arthur_sandes", challenge.nonce(), sign(pair, challenge));
        assertEquals(id, accounts.identify("Bearer " + login.token()).id());
        accounts.logout("Bearer " + login.token());
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
            () -> accounts.identify("Bearer " + login.token()));
        assertTrue(accounts.isFounder(id));
        assertThrows(org.springframework.dao.DuplicateKeyException.class,
            () -> db.update("INSERT INTO accounts(id,username) VALUES(RANDOM_UUID(),' ARTHUR_SANDES ')"));
    }
    static String sign(ECKeyPair pair, Accounts.Challenge challenge) {
        var signature =
            Sign.signPrefixedMessage(challenge.message().getBytes(java.nio.charset.StandardCharsets.UTF_8), pair);
        return "0x" + Numeric.toHexStringNoPrefix(signature.getR()) + Numeric.toHexStringNoPrefix(signature.getS())
            + Numeric.toHexStringNoPrefix(signature.getV());
    }
}
