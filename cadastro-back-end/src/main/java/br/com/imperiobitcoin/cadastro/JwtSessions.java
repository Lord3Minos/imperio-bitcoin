package br.com.imperiobitcoin.cadastro;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.text.ParseException;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Component
@DependsOnDatabaseInitialization
class JwtSessions {
    private static final String ISSUER = "imperio-cadastro";
    private final MACSigner signer;
    private final MACVerifier verifier;

    JwtSessions(JdbcTemplate db) throws JOSEException {
        byte[] secret = db.queryForObject("SELECT secret FROM jwt_key WHERE id = 1", byte[].class);
        signer = new MACSigner(secret);
        verifier = new MACVerifier(secret);
    }

    String issue(UUID accountId, Instant issuedAt, Instant expiresAt) {
        var claims = new JWTClaimsSet.Builder()
                .issuer(ISSUER)
                .subject(accountId.toString())
                .issueTime(Date.from(issuedAt))
                .expirationTime(Date.from(expiresAt))
                .jwtID(UUID.randomUUID().toString())
                .build();
        var jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        try {
            jwt.sign(signer);
            return jwt.serialize();
        } catch (JOSEException ex) {
            throw new IllegalStateException("Não foi possível assinar a sessão", ex);
        }
    }

    boolean hasValidSignature(String token) {
        try {
            var jwt = SignedJWT.parse(token);
            return JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) && jwt.verify(verifier)
                    && ISSUER.equals(jwt.getJWTClaimsSet().getIssuer());
        } catch (ParseException | JOSEException ex) {
            return false;
        }
    }
}
