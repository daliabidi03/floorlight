package tn.esprit.floorlight.identity.infrastructure;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.JWSObject;
import com.nimbusds.jose.Payload;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.proc.JWSVerificationKeySelector;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jwt.proc.DefaultJWTProcessor;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/**
 * Clés et vérification des jetons d'accès ES256 (ADR-005 §1). core-api est le seul à détenir la clé
 * privée ; il vérifie aussi lui-même chaque jeton reçu (défense en profondeur, le gateway l'a déjà fait).
 */
@Configuration
class JwtConfiguration {

    /** Tolérance commune à core-api, au gateway et aux services Python. */
    static final Duration CLOCK_SKEW = Duration.ofSeconds(30);

    @Bean
    ECKey jwtSigningKey(SecurityKeysProperties properties) {
        try {
            KeyFactory keyFactory = KeyFactory.getInstance("EC");
            ECPrivateKey privateKey = (ECPrivateKey) keyFactory.generatePrivate(new PKCS8EncodedKeySpec(
                    Base64.getDecoder().decode(properties.jwt().signingKey())));
            ECPublicKey publicKey = (ECPublicKey) keyFactory.generatePublic(new X509EncodedKeySpec(
                    Base64.getDecoder().decode(properties.jwt().publicKey())));
            ECKey key = new ECKey.Builder(Curve.P_256, publicKey)
                    .privateKey(privateKey)
                    .keyIDFromThumbprint()
                    .build();
            requireMatchingPair(key);
            return key;
        } catch (GeneralSecurityException | JOSEException | IllegalArgumentException exception) {
            throw new IllegalStateException(
                    "JWT_SIGNING_KEY / JWT_PUBLIC_KEY invalides : régénérez-les avec « task env »", exception);
        }
    }

    /** Une clé publique qui ne correspond pas à la clé privée rendrait tous les jetons invalides. */
    private static void requireMatchingPair(ECKey key) throws JOSEException {
        JWSObject probe = new JWSObject(new JWSHeader(JWSAlgorithm.ES256), new Payload("verification"));
        probe.sign(new ECDSASigner(key));
        if (!probe.verify(new ECDSAVerifier(key.toPublicJWK()))) {
            throw new IllegalStateException("JWT_PUBLIC_KEY ne correspond pas à JWT_SIGNING_KEY");
        }
    }

    @Bean
    JwtEncoder jwtEncoder(ECKey jwtSigningKey) {
        return new NimbusJwtEncoder(new ImmutableJWKSet<SecurityContext>(new JWKSet(jwtSigningKey)));
    }

    @Bean
    JwtDecoder jwtDecoder(ECKey jwtSigningKey, SecurityKeysProperties properties, Clock clock) {
        // Seul l'algorithme ES256 est accepté, avec la seule clé publique de core-api
        DefaultJWTProcessor<SecurityContext> processor = new DefaultJWTProcessor<>();
        processor.setJWSKeySelector(new JWSVerificationKeySelector<>(
                JWSAlgorithm.ES256, new ImmutableJWKSet<>(new JWKSet(jwtSigningKey.toPublicJWK()))));
        // Les dates et l'émetteur sont vérifiés par les validateurs ci-dessous, avec la même tolérance partout
        processor.setJWTClaimsSetVerifier((claims, context) -> {});
        NimbusJwtDecoder decoder = new NimbusJwtDecoder(processor);
        // Dates jugées à l'horloge de l'application, celle qui a émis le jeton (les tests, le rejeu
        // des clients de démonstration la remplacent)
        JwtTimestampValidator timestamps = new JwtTimestampValidator(CLOCK_SKEW);
        timestamps.setClock(clock);
        List<OAuth2TokenValidator<Jwt>> validators = List.of(
                timestamps,
                new JwtIssuerValidator(properties.jwt().issuer()),
                new JwtClaimValidator<List<String>>(
                        JwtClaimNames.AUD,
                        audience -> audience != null
                                && audience.contains(properties.jwt().audience())));
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(validators));
        return decoder;
    }
}
