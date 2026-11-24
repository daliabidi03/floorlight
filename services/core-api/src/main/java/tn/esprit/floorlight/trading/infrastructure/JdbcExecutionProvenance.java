package tn.esprit.floorlight.trading.infrastructure;

import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.portfolio.ExecutionProvenance;

/** Les modes des prix des exécutions, en une lecture pour plusieurs portefeuilles (ADR-107 D3). */
@Repository
class JdbcExecutionProvenance implements ExecutionProvenance {

    private final JdbcClient jdbc;

    JdbcExecutionProvenance(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private record SourceCount(UUID portfolioId, Optional<String> source, long count) {}

    @Override
    public Map<UUID, PriceModes> of(Collection<UUID> portfolioIds) {
        if (portfolioIds.isEmpty()) {
            return Map.of();
        }
        List<SourceCount> counts = jdbc.sql("SELECT portfolio_id, price_source, count(*) AS executions"
                        + " FROM core.executions WHERE portfolio_id IN (:ids) GROUP BY portfolio_id, price_source")
                .param("ids", List.copyOf(portfolioIds))
                .query((row, rowNumber) -> new SourceCount(
                        row.getObject("portfolio_id", UUID.class),
                        Optional.ofNullable(row.getString("price_source")),
                        row.getLong("executions")))
                .list();
        Map<UUID, Set<PriceMode>> modes = new HashMap<>();
        Map<UUID, Long> unrecorded = new HashMap<>();
        for (SourceCount line : counts) {
            Optional<PriceMode> mode = line.source().flatMap(PriceMode::ofSource);
            if (mode.isPresent()) {
                modes.computeIfAbsent(line.portfolioId(), id -> EnumSet.noneOf(PriceMode.class))
                        .add(mode.get());
            } else {
                unrecorded.merge(line.portfolioId(), line.count(), Long::sum);
            }
        }
        Map<UUID, PriceModes> result = new HashMap<>();
        for (UUID portfolioId : portfolioIds) {
            result.put(
                    portfolioId,
                    new PriceModes(
                            modes.getOrDefault(portfolioId, Set.of()), unrecorded.getOrDefault(portfolioId, 0L)));
        }
        return result;
    }
}
