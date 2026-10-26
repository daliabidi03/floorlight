package tn.esprit.salledemarche.admin.infrastructure;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.salledemarche.admin.domain.DatabaseProbe;

/** Vérifie que PostgreSQL répond à une requête triviale. */
@Component
class JdbcDatabaseProbe implements DatabaseProbe {

    private static final Logger LOGGER = LoggerFactory.getLogger(JdbcDatabaseProbe.class);

    private final JdbcTemplate jdbcTemplate;

    JdbcDatabaseProbe(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public boolean isReachable() {
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            return true;
        } catch (DataAccessException error) {
            LOGGER.atWarn()
                    .addKeyValue("error", error.getClass().getSimpleName())
                    .log("base de données injoignable");
            return false;
        }
    }
}
