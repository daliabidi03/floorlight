package tn.esprit.floorlight.identity.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.OidcProvider;
import tn.esprit.floorlight.identity.domain.OidcRequest;
import tn.esprit.floorlight.identity.domain.OidcRequests;

/** Les demandes en cours chez les fournisseurs, en SQL : seules les empreintes sont gardées. */
@Repository
class JdbcOidcRequests implements OidcRequests {

    private final JdbcClient jdbc;

    JdbcOidcRequests(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void save(OidcRequest request, Instant now) {
        jdbc.sql("INSERT INTO core.oidc_requests (state_hash, provider, intent, user_id, nonce, binding_hash,"
                        + " created_at, expires_at, redirect_base)"
                        + " VALUES (:stateHash, :provider, :intent, :userId, :nonce, :bindingHash, :now, :expiresAt,"
                        + " :redirectBase)")
                .param("stateHash", request.stateHash())
                .param("provider", request.provider().name())
                .param("intent", request.intent().name())
                .param("userId", request.userId())
                .param("nonce", request.nonce())
                .param("bindingHash", request.bindingHash())
                .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                .param("expiresAt", OffsetDateTime.ofInstant(request.expiresAt(), ZoneOffset.UTC))
                .param("redirectBase", request.redirectBase())
                .update();
    }

    @Override
    public Optional<OidcRequest> consume(String stateHash, Instant now) {
        // Une seule utilisation, même si deux retours arrivent ensemble : la ligne est marquée d'abord
        return jdbc.sql("UPDATE core.oidc_requests SET used_at = :now WHERE state_hash = :stateHash"
                        + " AND used_at IS NULL AND expires_at > :now"
                        + " RETURNING provider, intent, user_id, nonce, binding_hash, expires_at, redirect_base")
                .param("stateHash", stateHash)
                .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                .query((row, rowNumber) -> new OidcRequest(
                        stateHash,
                        OidcProvider.valueOf(row.getString("provider")),
                        OidcRequest.Intent.valueOf(row.getString("intent")),
                        row.getObject("user_id", UUID.class),
                        row.getString("nonce"),
                        row.getString("binding_hash"),
                        row.getObject("expires_at", OffsetDateTime.class).toInstant(),
                        row.getString("redirect_base")))
                .optional();
    }
}
