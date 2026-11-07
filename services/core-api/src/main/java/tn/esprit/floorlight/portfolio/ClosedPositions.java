package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour le coach de débriefing (EXT-03) : les positions fermées par
 * des ordres, de la plus récente à la plus ancienne. Une position retirée par une réinitialisation
 * n'a rien à raconter : elle n'y figure pas. Lecture seule.
 */
public interface ClosedPositions {

    List<ClosedPosition> closedByTradingOf(UUID portfolioId);

    /**
     * Une position fermée.
     *
     * @param entryPrice prix moyen d'entrée, dans la devise de cotation
     * @param exitPrice prix moyen de sortie, dans la devise de cotation
     * @param realizedPnl P&L réalisé, frais compris, dans la devise du portefeuille
     * @param fees frais payés pendant sa vie, dans la devise du portefeuille
     */
    record ClosedPosition(
            UUID positionId,
            String symbol,
            BigDecimal quantity,
            BigDecimal entryPrice,
            BigDecimal exitPrice,
            String currency,
            String referenceCurrency,
            BigDecimal realizedPnl,
            BigDecimal fees,
            Instant openedAt,
            Instant closedAt) {}
}
