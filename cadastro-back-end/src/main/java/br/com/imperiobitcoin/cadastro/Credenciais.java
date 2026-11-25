package br.com.imperiobitcoin.cadastro;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.StringJoiner;

final class Credenciais {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String[] WORDS = """
            abelha acaso acervo afeto agora areia aroma atlas
            bambu barco belo bolso brisa broto cacau calmo
            campo canoa chave claro cobre cofre coral costa
            dado delta duna eco erva fase fauna ferro
            folha fonte forno fruto gelo giz grilo horta
            ilha ipomeia janela lago lente letra lima lobo
            lua mapa mata mel milho moeda monte morro
            naval neve ninho norte nuvem onda ouro palco
            """.strip().split("\\s+");

    private Credenciais() {
    }

    static byte[] randomBytes(int size) {
        byte[] bytes = new byte[size];
        RANDOM.nextBytes(bytes);
        return bytes;
    }

    static String mnemonic() {
        StringJoiner phrase = new StringJoiner(" ");
        for (int index = 0; index < 22; index++) {
            phrase.add(WORDS[RANDOM.nextInt(WORDS.length)]);
        }
        return phrase.toString();
    }

    static byte[] mnemonicHash(String phrase, byte[] salt) {
        PBEKeySpec spec = new PBEKeySpec(phrase.toCharArray(), salt, 310_000, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("PBKDF2 indisponível", ex);
        } finally {
            spec.clearPassword();
        }
    }

    static String sessionToken() {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes(32));
    }

    static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("SHA-256 indisponível", ex);
        }
    }
}
