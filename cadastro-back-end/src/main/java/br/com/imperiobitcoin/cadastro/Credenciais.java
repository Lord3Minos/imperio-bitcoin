package br.com.imperiobitcoin.cadastro;

import org.web3j.crypto.Keys;
import org.web3j.crypto.Sign;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.security.SignatureException;
import java.util.Base64;
import java.util.regex.Pattern;

final class Credenciais {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final BigInteger CURVE_ORDER = Sign.CURVE_PARAMS.getN();
    private static final Pattern SIGNATURE_HEX = Pattern.compile("0x[0-9a-fA-F]{130}");

    private Credenciais() {
    }

    static byte[] randomBytes(int size) {
        byte[] bytes = new byte[size];
        RANDOM.nextBytes(bytes);
        return bytes;
    }

    static boolean validSignature(String address, String message, String signature) {
        if (signature == null || !SIGNATURE_HEX.matcher(signature).matches()) {
            return false;
        }
        try {
            Sign.SignatureData data = Sign.signatureDataFromHex(signature);
            int recovery = Byte.toUnsignedInt(data.getV()[0]);
            if (recovery > 30 || !validScalar(data.getR()) || !validScalar(data.getS())) {
                return false;
            }
            BigInteger key = Sign.signedPrefixedMessageToKey(message.getBytes(StandardCharsets.UTF_8), data);
            return key.signum() > 0 && address.equalsIgnoreCase("0x" + Keys.getAddress(key));
        } catch (SignatureException | IllegalArgumentException | ArithmeticException ex) {
            return false;
        }
    }

    private static boolean validScalar(byte[] encoded) {
        BigInteger scalar = new BigInteger(1, encoded);
        return scalar.signum() > 0 && scalar.compareTo(CURVE_ORDER) < 0;
    }

    static byte[] legacyMnemonicHash(String phrase, byte[] salt) {
        PBEKeySpec spec = new PBEKeySpec(phrase.toCharArray(), salt, 310_000, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("PBKDF2 indisponível", ex);
        } finally {
            spec.clearPassword();
        }
    }

    static String nonce() {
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
