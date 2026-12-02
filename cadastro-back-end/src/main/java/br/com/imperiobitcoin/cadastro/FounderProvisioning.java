package br.com.imperiobitcoin.cadastro;

import java.io.Console;
import java.util.Arrays;
import java.util.UUID;
import java.util.function.Consumer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.web3j.crypto.Bip32ECKeyPair;
import org.web3j.crypto.Keys;
import org.web3j.crypto.MnemonicUtils;

@Component
class FounderProvisioning {
    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    FounderProvisioning(JdbcTemplate db, TransactionTemplate tx) {
        this.db = db;
        this.tx = tx;
    }

    void interactive() {
        Console console = System.console();
        if (console == null)
            throw new IllegalStateException("Abra um terminal interativo privado.");
        UUID id = provision(phrase -> {
            console.printf(
                "\033[?1049hFrase exclusiva de autenticação do portal. Anote em papel.%n%n%s%n%n", phrase);
            char[] confirmation = console.readPassword("Confirme as 12 palavras para concluir: ");
            console.printf("\033[2J\033[H\033[?1049l");
            try {
                if (confirmation == null || !phrase.contentEquals(java.nio.CharBuffer.wrap(confirmation)))
                    throw new IllegalStateException("Confirmação divergente. Provisionamento cancelado.");
            } finally {
                if (confirmation != null)
                    Arrays.fill(confirmation, '\0');
            }
        });
        console.printf("UUID fundacional verificado: %s%n", id);
    }

    UUID provision(Consumer<String> deliver) {
        return tx.execute(status -> {
            var existing =
                db.queryForList("SELECT account_id FROM founding_account WHERE singleton=1", UUID.class);
            if (!existing.isEmpty())
                return existing.get(0);
            if (db.queryForObject(
                    "SELECT COUNT(*) FROM accounts WHERE username_key='arthur_sandes'", Integer.class)
                != 0)
                throw new IllegalStateException(
                    "Conta preexistente sem vínculo verificado. Comprove a titularidade antes de prosseguir.");
            String phrase = MnemonicUtils.generateMnemonic(Credenciais.randomBytes(16));
            var master = Bip32ECKeyPair.generateKeyPair(MnemonicUtils.generateSeed(phrase, ""));
            UUID id = UUID.randomUUID();
            db.update("INSERT INTO accounts(id,username,public_address) VALUES (?,'arthur_sandes',?)", id,
                "0x" + Keys.getAddress(master));
            db.update("INSERT INTO founding_account VALUES (1,?)", id);
            deliver.accept(phrase);
            return id;
        });
    }
}
