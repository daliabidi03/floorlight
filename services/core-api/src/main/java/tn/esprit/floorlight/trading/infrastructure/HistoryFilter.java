package tn.esprit.floorlight.trading.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.HistorySortField;

/**
 * Les filtres de l'historique en SQL, communs à la page et à l'export (TRD-05, EXT-147) : toujours
 * des paramètres ; la colonne de tri vient d'une liste fermée, jamais de la requête du client.
 */
record HistoryFilter(String where, Map<String, Object> parameters) {

    static final String FROM = " FROM core.executions e JOIN core.orders o ON o.id = e.order_id";

    static final Map<HistorySortField, String> SORT_COLUMNS = Map.of(
            HistorySortField.EXECUTED_AT, "e.executed_at",
            HistorySortField.SYMBOL, "e.symbol",
            HistorySortField.QUANTITY, "e.quantity",
            HistorySortField.PRICE, "e.price",
            HistorySortField.NOTIONAL, "e.notional");

    /**
     * @param retiredPortfolioIds les portefeuilles d'exemple retirés du compte (ADR-107 D4) : leurs
     *     exécutions sortent de l'historique comme le portefeuille sort de l'écran
     */
    static HistoryFilter of(HistoryCriteria criteria, Set<UUID> retiredPortfolioIds) {
        List<String> conditions = new ArrayList<>(List.of("o.owner_id = :ownerId"));
        Map<String, Object> parameters = new HashMap<>(Map.of("ownerId", criteria.ownerId()));
        if (!retiredPortfolioIds.isEmpty()) {
            conditions.add("e.portfolio_id NOT IN (:retiredPortfolioIds)");
            parameters.put("retiredPortfolioIds", List.copyOf(retiredPortfolioIds));
        }
        criteria.portfolioId().ifPresent(portfolioId -> {
            conditions.add("e.portfolio_id = :portfolioId");
            parameters.put("portfolioId", portfolioId);
        });
        criteria.from().ifPresent(from -> {
            conditions.add("e.executed_at >= :from");
            parameters.put("from", utc(from));
        });
        criteria.to().ifPresent(to -> {
            conditions.add("e.executed_at < :to");
            parameters.put("to", utc(to));
        });
        criteria.symbol().ifPresent(symbol -> {
            conditions.add("e.symbol = :symbol");
            parameters.put("symbol", symbol);
        });
        criteria.side().ifPresent(side -> {
            conditions.add("e.side = :side");
            parameters.put("side", side.name());
        });
        criteria.orderType().ifPresent(orderType -> {
            conditions.add("o.order_type = :orderType");
            parameters.put("orderType", orderType.name());
        });
        return new HistoryFilter(" WHERE " + String.join(" AND ", conditions), parameters);
    }

    /** Horodatages en UTC, comme ils sont enregistrés (CLAUDE.md §3). */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
