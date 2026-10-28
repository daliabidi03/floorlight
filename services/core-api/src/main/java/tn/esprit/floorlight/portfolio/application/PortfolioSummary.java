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
        boolean isValuationComplete,
        int openPositionCount,
        Instant createdAt,
        Instant resetAt) {

    /**
     * @param investedValue positions au dernier cours, converties (F-TRD-02)
     * @param isValuationComplete faux si un cours ou un taux manque : la valeur est alors estimée
     */
    static PortfolioSummary of(
            Portfolio portfolio, BigDecimal investedValue, boolean isValuationComplete, int openPositionCount) {
        BigDecimal total = portfolio.cash().add(investedValue);
        return new PortfolioSummary(
                portfolio.id(),
                portfolio.name(),
                portfolio.referenceCurrency(),
                portfolio.initialCapital(),
                portfolio.cash(),
                investedValue,
                total,
                total.subtract(portfolio.initialCapital()),
                isValuationComplete,
                openPositionCount,
                portfolio.createdAt(),
                portfolio.resetAt().orElse(null));
    }
}
