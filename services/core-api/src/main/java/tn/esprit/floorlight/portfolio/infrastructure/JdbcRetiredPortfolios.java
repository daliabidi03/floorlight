package tn.esprit.floorlight.portfolio.infrastructure;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.portfolio.RetiredPortfolios;

/**
 * Lu en SQL : l'entité {@code Portfolio} ne voit jamais un portefeuille retiré (ADR-107 D4), ce
 * module seul sait les retrouver.
 */
@Repository
class JdbcRetiredPortfolios implements RetiredPortfolios {

    private final JdbcClient jdbc;

    JdbcRetiredPortfolios(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Set<UUID> idsOf(UUID ownerId) {
        return new HashSet<>(
                jdbc.sql("SELECT id FROM core.portfolios WHERE owner_id = :ownerId AND retired_at IS NOT NULL")
                        .param("ownerId", ownerId)
                        .query(UUID.class)
                        .list());
    }
}
