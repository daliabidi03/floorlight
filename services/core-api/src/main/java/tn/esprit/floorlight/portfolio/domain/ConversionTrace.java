package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

/**
 * Conversion de devises d'une exécution, tracée au journal (TRD-04, ADR-012 D2).
 *
 * @param rate 1 unité de la devise de cotation = {@code rate} unités de la devise du portefeuille
 * @param pairs paires du catalogue utilisées (« EURUSD », « GBPUSD USDTND »), vide pour une même devise
 * @param source {@code SIMULATED}, {@code HISTORICAL_REPLAY} ou {@code REAL_DELAYED}
 * @param quotedAt instant de la cotation la plus ancienne utilisée
 */
public record ConversionTrace(BigDecimal rate, String pairs, String source, Instant quotedAt) {

    public ConversionTrace {
        Objects.requireNonNull(rate, "rate");
        Objects.requireNonNull(pairs, "pairs");
        Objects.requireNonNull(source, "source");
        Objects.requireNonNull(quotedAt, "quotedAt");
    }

    /** Le montant converti dans la devise du portefeuille, à ses décimales (F-TRD-01, F-TRD-03). */
    public BigDecimal convert(BigDecimal amount, ReferenceCurrency currency) {
        return currency.round(amount.multiply(rate));
    }
}
