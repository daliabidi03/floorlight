package tn.esprit.floorlight.audit.infrastructure;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.audit.domain.ExternalAuditEvents;

/** Table {@code core.audit_external_events} : un identifiant reçu deux fois n'est gardé qu'une fois. */
@Repository
class JdbcExternalAuditEvents implements ExternalAuditEvents {

    private final JdbcTemplate jdbcTemplate;

    JdbcExternalAuditEvents(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public boolean registerIfNew(UUID eventId, String service, Instant receivedAt) {
        int inserted = jdbcTemplate.update(
                "INSERT INTO core.audit_external_events (event_id, service, received_at) VALUES (?, ?, ?)"
                        + " ON CONFLICT (event_id) DO NOTHING",
                eventId,
                service,
                Timestamp.from(receivedAt));
        return inserted == 1;
    }
}
