package tn.esprit.floorlight.market;

import java.math.BigDecimal;
import java.util.Objects;
import java.util.Optional;

/**
 * Caractéristiques d'un instrument du catalogue de market-engine, gardées en cache par core-api
 * (ADR-012 D6) : de quoi valider un ordre et valoriser une position.
 *
 * @param assetClass {@code EQUITY}, {@code BOND}, {@code COMMODITY}, {@code FOREX} ou {@code INDEX}
 * @param currency devise de cotation (ISO 4217)
 * @param isTradable faux pour un indice : on le suit, on ne l'achète pas
 * @param isin code ISIN, quand le catalogue le connaît (export détaillé de l'historique, EXT-147)
 */
public record InstrumentTerms(
        String symbol,
        String name,
        String assetClass,
        String marketCode,
        String currency,
        BigDecimal tickSize,
        BigDecimal lotSize,
        boolean isTradable,
        Optional<String> isin) {

    /** Sans ISIN connu. */
    public InstrumentTerms(
            String symbol,
            String name,
            String assetClass,
            String marketCode,
            String currency,
            BigDecimal tickSize,
            BigDecimal lotSize,
            boolean isTradable) {
        this(symbol, name, assetClass, marketCode, currency, tickSize, lotSize, isTradable, Optional.empty());
    }

    public InstrumentTerms {
        Objects.requireNonNull(isin, "isin");
        Objects.requireNonNull(symbol, "symbol");
        Objects.requireNonNull(currency, "currency");
        Objects.requireNonNull(tickSize, "tickSize");
        Objects.requireNonNull(lotSize, "lotSize");
    }
}
