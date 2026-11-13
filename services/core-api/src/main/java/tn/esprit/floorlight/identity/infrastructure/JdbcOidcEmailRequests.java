package tn.esprit.floorlight.identity.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.OidcEmailRequest;
import tn.esprit.floorlight.identity.domain.OidcEmailRequests;
import tn.esprit.floorlight.identity.domain.OidcProvider;

/** Les identités en attente d'une adresse, en SQL : le jeton n'est gardé qu'en empreinte. */
@Repository
class JdbcOidcEmailRequests implements OidcEmailRequests {

    private final JdbcClient jdbc;

    JdbcOidcEmailRequests(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void save(OidcEmailRequest request, Instant now) {
        jdbc.sql("INSERT INTO core.oidc_email_requests (token_hash, provider, subject, display_name, created_at,"
                        + " expires_at) VALUES (:tokenHash, :provider, :subject, :displayName, :now, :expiresAt)")
                .param("tokenHash", request.tokenHash())
                .param("provider", request.provider().name())
                .param("subject", request.subject())
                .param("displayName", request.displayName())
                .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                .param("expiresAt", OffsetDateTime.ofInstant(request.expiresAt(), ZoneOffset.UTC))
                .update();
    }

    @Override
    public Optional<OidcEmailRequest> consume(String tokenHash, Instant now) {
        // Une seule utilisation, même si deux envois arrivent ensemble : la ligne est marquée d'abord
        return jdbc.sql("UPDATE core.oidc_email_requests SET used_at = :now WHERE token_hash = :tokenHash"
                        + " AND used_at IS NULL AND expires_at > :now"
                        + " RETURNING provider, subject, display_name, expires_at")
                .param("tokenHash", tokenHash)
                .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                .query((row, rowNumber) -> new OidcEmailRequest(
                        tokenHash,
                        OidcProvider.valueOf(row.getString("provider")),
                        row.getString("subject"),
                        row.getString("display_name"),
                        row.getObject("expires_at", OffsetDateTime.class).toInstant()))
                .optional();
    }
}
