package tn.esprit.floorlight.identity.infrastructure;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.security.KeyFactory;
import java.security.NoSuchAlgorithmException;
import java.security.interfaces.ECPrivateKey;
import java.security.spec.InvalidKeySpecException;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;

/**
 * Le secret client de « Sign in with Apple » (ADR-051 D3) : un JWT signé ES256 par la clé privée de
 * l'équipe ({@code .p8}), valable 5 minutes, refait à chaque échange de code.
 */
final class AppleClientSecret {

    static final String AUDIENCE = "https://appleid.apple.com";
    static final Duration LIFETIME = Duration.ofMinutes(5);

    private AppleClientSecret() {}

    static String create(String teamId, String clientId, String keyId, String privateKeyPem, Instant now) {
        try {
            JWTClaimsSet claims = new JWTClaimsSet.Builder()
                    .issuer(teamId)
                    .subject(clientId)
                    .audience(AUDIENCE)
                    .issueTime(Date.from(now))
                    .expirationTime(Date.from(now.plus(LIFETIME)))
                    .build();
            SignedJWT jwt = new SignedJWT(
                    new JWSHeader.Builder(JWSAlgorithm.ES256).keyID(keyId).build(), claims);
            jwt.sign(new ECDSASigner(privateKeyOf(privateKeyPem)));
            return jwt.serialize();
        } catch (JOSEException | NoSuchAlgorithmException | InvalidKeySpecException exception) {
            throw new IllegalStateException("Clé privée Apple illisible : vérifiez APPLE_PRIVATE_KEY", exception);
        }
    }

    static ECPrivateKey privateKeyOf(String pem) throws NoSuchAlgorithmException, InvalidKeySpecException {
        String body = pem.replace("\\n", "\n")
                .replace("-----BEGIN PRIVATE KEY-----", "")
                .replace("-----END PRIVATE KEY-----", "")
                .replaceAll("\\s", "");
        byte[] encoded = Base64.getDecoder().decode(body);
        return (ECPrivateKey) KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(encoded));
    }
}
