package tn.esprit.floorlight.identity.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.KnownDevices;

/** Les appareils déjà vus, en SQL : seule l'empreinte HMAC est gardée. */
@Repository
class JdbcKnownDevices implements KnownDevices {

    private final JdbcClient jdbc;

    JdbcKnownDevices(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Recognition remember(UUID userId, String fingerprint, Instant now) {
        // « xmax = 0 » : la ligne vient d'être insérée, l'appareil était donc inconnu ; le compte des
        // appareils d'avant dit s'il s'agit du tout premier
        return jdbc.sql("WITH previous AS (SELECT count(*) AS devices FROM core.known_devices WHERE user_id = :userId)"
                        + " INSERT INTO core.known_devices (user_id, fingerprint, first_seen_at, last_seen_at)"
                        + " VALUES (:userId, :fingerprint, :now, :now)"
                        + " ON CONFLICT (user_id, fingerprint) DO UPDATE SET last_seen_at = :now"
                        + " RETURNING (xmax = 0) AS is_new, (SELECT devices FROM previous) AS previous_devices")
                .param("userId", userId)
                .param("fingerprint", fingerprint)
                .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                .query((row, rowNumber) -> {
                    if (!row.getBoolean("is_new")) {
                        return Recognition.KNOWN;
                    }
                    return row.getLong("previous_devices") == 0 ? Recognition.FIRST_DEVICE : Recognition.NEW_DEVICE;
                })
                .single();
    }

    @Override
    public void forgetAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.known_devices WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }
}
