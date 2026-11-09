package tn.esprit.floorlight.identity.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.ExternalIdentities;
import tn.esprit.floorlight.identity.domain.ExternalIdentityLink;
import tn.esprit.floorlight.identity.domain.OidcProvider;

/** Les liaisons aux fournisseurs en SQL (JDBC). */
@Repository
class JdbcExternalIdentities implements ExternalIdentities {

    private static final String COLUMNS = "id, user_id, provider, subject, email_hint, status,"
            + " confirmation_token_hash, created_at, confirmed_at";

    private final JdbcClient jdbc;

    JdbcExternalIdentities(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<ExternalIdentityLink> findByProviderAndSubject(OidcProvider provider, String subject) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.external_identities WHERE provider = :provider"
                        + " AND subject = :subject")
                .param("provider", provider.name())
                .param("subject", subject)
                .query((row, rowNumber) -> linkOf(row))
                .optional();
    }

    @Override
    public Optional<ExternalIdentityLink> findPendingByTokenHash(String tokenHash) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.external_identities"
                        + " WHERE confirmation_token_hash = :hash AND status = 'PENDING'")
                .param("hash", tokenHash)
                .query((row, rowNumber) -> linkOf(row))
                .optional();
    }

    @Override
    public List<ExternalIdentityLink> findAllOf(UUID userId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.external_identities WHERE user_id = :userId"
                        + " ORDER BY created_at, id")
                .param("userId", userId)
                .query((row, rowNumber) -> linkOf(row))
                .list();
    }

    @Override
    public void save(ExternalIdentityLink link) {
        jdbc.sql("INSERT INTO core.external_identities (" + COLUMNS + ") VALUES (:id, :userId, :provider, :subject,"
                        + " :emailHint, :status, :tokenHash, :createdAt, :confirmedAt)"
                        + " ON CONFLICT (provider, subject) DO UPDATE SET user_id = excluded.user_id,"
                        + " email_hint = excluded.email_hint, status = excluded.status,"
                        + " confirmation_token_hash = excluded.confirmation_token_hash,"
                        + " created_at = excluded.created_at, confirmed_at = excluded.confirmed_at"
                        + " WHERE core.external_identities.status = 'PENDING'")
                .param("id", link.id())
                .param("userId", link.userId())
                .param("provider", link.provider().name())
                .param("subject", link.subject())
                .param("emailHint", link.emailHint())
                .param("status", link.status().name())
                .param("tokenHash", link.confirmationTokenHash())
                .param("createdAt", OffsetDateTime.ofInstant(link.createdAt(), ZoneOffset.UTC))
                .param(
                        "confirmedAt",
                        link.confirmedAt() == null
                                ? null
                                : OffsetDateTime.ofInstant(link.confirmedAt(), ZoneOffset.UTC))
                .update();
    }

    @Override
    public boolean confirm(UUID linkId, Instant now) {
        return jdbc.sql("UPDATE core.external_identities SET status = 'ACTIVE', confirmation_token_hash = NULL,"
                                + " confirmed_at = :now WHERE id = :id AND status = 'PENDING'")
                        .param("id", linkId)
                        .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                        .update()
                == 1;
    }

    @Override
    public boolean delete(UUID linkId, UUID userId) {
        return jdbc.sql("DELETE FROM core.external_identities WHERE id = :id AND user_id = :userId")
                        .param("id", linkId)
                        .param("userId", userId)
                        .update()
                == 1;
    }

    @Override
    public void deleteAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.external_identities WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }

    private static ExternalIdentityLink linkOf(ResultSet row) throws SQLException {
        OffsetDateTime confirmed = row.getObject("confirmed_at", OffsetDateTime.class);
        return new ExternalIdentityLink(
                row.getObject("id", UUID.class),
                row.getObject("user_id", UUID.class),
                OidcProvider.valueOf(row.getString("provider")),
                row.getString("subject"),
                row.getString("email_hint"),
                ExternalIdentityLink.Status.valueOf(row.getString("status")),
                row.getString("confirmation_token_hash"),
                row.getObject("created_at", OffsetDateTime.class).toInstant(),
                confirmed == null ? null : confirmed.toInstant());
    }
}
