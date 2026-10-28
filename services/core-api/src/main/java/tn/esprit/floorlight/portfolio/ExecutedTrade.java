package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import tn.esprit.floorlight.market.ExchangeRate;

/**
 * Une exécution à inscrire au portefeuille, montants dans la devise de cotation de l'instrument.
 *
 * @param rate taux de la devise de cotation vers la devise du portefeuille, tracé au journal
 */
public record ExecutedTrade(
        UUID portfolioId,
        UUID executionId,
        String symbol,
        String assetClass,
        TradeSide side,
        BigDecimal quantity,
        BigDecimal price,
        String priceCurrency,
        BigDecimal notional,
        BigDecimal commission,
        ExchangeRate rate,
        Instant executedAt) {

    public ExecutedTrade {
        Objects.requireNonNull(portfolioId, "portfolioId");
        Objects.requireNonNull(executionId, "executionId");
        Objects.requireNonNull(side, "side");
        Objects.requireNonNull(rate, "rate");
        Objects.requireNonNull(executedAt, "executedAt");
    }
}
