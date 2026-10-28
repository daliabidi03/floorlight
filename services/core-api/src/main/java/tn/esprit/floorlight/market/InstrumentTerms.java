package tn.esprit.floorlight.market;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * Caractéristiques d'un instrument du catalogue de market-engine, gardées en cache par core-api
 * (ADR-012 D6) : de quoi valider un ordre et valoriser une position.
 *
 * @param assetClass {@code EQUITY}, {@code BOND}, {@code COMMODITY}, {@code FOREX} ou {@code INDEX}
 * @param currency devise de cotation (ISO 4217)
 * @param isTradable faux pour un indice : on le suit, on ne l'achète pas
 */
public record InstrumentTerms(
        String symbol,
        String name,
        String assetClass,
        String marketCode,
        String currency,
        BigDecimal tickSize,
        BigDecimal lotSize,
        boolean isTradable) {

    public InstrumentTerms {
        Objects.requireNonNull(symbol, "symbol");
        Objects.requireNonNull(currency, "currency");
        Objects.requireNonNull(tickSize, "tickSize");
        Objects.requireNonNull(lotSize, "lotSize");
    }
}
