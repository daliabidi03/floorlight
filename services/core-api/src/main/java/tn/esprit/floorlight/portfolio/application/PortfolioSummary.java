package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;

/**
 * Ce qu'affiche un portefeuille (UI-03) : liquidités, valeur investie et valeur totale, en devise de
 * référence, et le gain depuis l'ouverture (ou la dernière réinitialisation).
 */
public record PortfolioSummary(
        UUID id,
        String name,
        ReferenceCurrency referenceCurrency,
        BigDecimal initialCapital,
        BigDecimal cash,
        BigDecimal investedValue,
        BigDecimal totalValue,
        BigDecimal profitSinceStart,
        Instant createdAt,
        Instant resetAt) {

    /** Sans position : tout est en liquidités. */
    static PortfolioSummary cashOnly(Portfolio portfolio) {
        BigDecimal invested = BigDecimal.ZERO.setScale(portfolio.cash().scale());
        return new PortfolioSummary(
                portfolio.id(),
                portfolio.name(),
                portfolio.referenceCurrency(),
                portfolio.initialCapital(),
                portfolio.cash(),
                invested,
                portfolio.cash(),
                portfolio.cash().subtract(portfolio.initialCapital()),
                portfolio.createdAt(),
                portfolio.resetAt().orElse(null));
    }
}
