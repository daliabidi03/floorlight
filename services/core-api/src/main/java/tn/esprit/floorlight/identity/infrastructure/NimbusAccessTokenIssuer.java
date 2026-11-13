package tn.esprit.floorlight.identity.infrastructure;

import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccountType;

/**
 * Jetons d'accès JWT signés en ES256 (ADR-005 §1). Le contenu se limite à l'identifiant, aux rôles,
 * aux permissions et au type de compte : aucune donnée personnelle (SEC-05).
 */
@Component
class NimbusAccessTokenIssuer implements AccessTokenIssuer {

    private final JwtEncoder encoder;
    private final ECKey signingKey;
    private final SecurityKeysProperties properties;
    private final Clock clock;

    NimbusAccessTokenIssuer(JwtEncoder encoder, ECKey signingKey, SecurityKeysProperties properties, Clock clock) {
        this.encoder = encoder;
        this.signingKey = signingKey;
        this.properties = properties;
        this.clock = clock;
    }

    @Override
    public IssuedAccessToken issue(
            UUID userId, Set<String> roles, Set<String> permissions, AccountType accountType, UUID sessionId) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(properties.jwt().accessTokenLifetime());
        JwtClaimsSet.Builder builder = JwtClaimsSet.builder()
                .issuer(properties.jwt().issuer())
                .audience(List.of(properties.jwt().audience()))
                .subject(userId.toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .id(UUID.randomUUID().toString())
                .claim("roles", roles.stream().sorted().toList())
                .claim("permissions", permissions.stream().sorted().toList())
                .claim("accountType", accountType.name());
        if (sessionId != null) {
            builder.claim("sid", sessionId.toString());
        }
        JwtClaimsSet claims = builder.build();
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.ES256)
                .keyId(signingKey.getKeyID())
                .type("JWT")
                .build();
        String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new IssuedAccessToken(token, expiresAt);
    }

    @Override
    public Map<String, Object> publicJwks() {
        return new JWKSet(signingKey.toPublicJWK()).toJSONObject();
    }
}
