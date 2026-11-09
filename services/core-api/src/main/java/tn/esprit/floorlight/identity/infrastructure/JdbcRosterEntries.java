package tn.esprit.floorlight.identity.infrastructure;

import java.sql.Array;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.RosterEntries;

/** Les comptes et leurs rôles en une requête SQL (JDBC), par pseudonyme. */
@Repository
class JdbcRosterEntries implements RosterEntries {

    private final JdbcClient jdbc;

    JdbcRosterEntries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<RosterEntry> findAll() {
        return jdbc.sql("SELECT u.id, u.display_name, u.account_type, u.status, u.is_demo, u.last_login_at,"
                        + " array_remove(array_agg(r.role_code ORDER BY r.role_code), NULL) AS roles"
                        + " FROM core.users u LEFT JOIN core.user_roles r ON r.user_id = u.id"
                        + " WHERE u.status <> 'DELETED'"
                        + " GROUP BY u.id ORDER BY lower(u.display_name), u.id")
                .query((row, rowNumber) -> {
                    OffsetDateTime lastLogin = row.getObject("last_login_at", OffsetDateTime.class);
                    return new RosterEntry(
                            row.getObject("id", UUID.class),
                            row.getString("display_name"),
                            AccountType.valueOf(row.getString("account_type")),
                            rolesOf(row.getArray("roles")),
                            AccountStatus.valueOf(row.getString("status")),
                            row.getBoolean("is_demo"),
                            lastLogin == null ? null : lastLogin.toInstant());
                })
                .list();
    }

    private static List<String> rolesOf(Array roles) throws SQLException {
        return roles == null ? List.of() : Arrays.asList((String[]) roles.getArray());
    }
}
