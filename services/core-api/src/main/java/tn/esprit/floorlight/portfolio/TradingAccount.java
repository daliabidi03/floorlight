package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Ce que le trading doit savoir d'un portefeuille pour accepter un ordre.
 *
 * @param referenceCurrency devise des liquidités (ISO 4217)
 * @param openQuantities quantité détenue par instrument (positions ouvertes)
 * @param tradingWindow fenêtre d'un portefeuille de concours ; nulle pour un portefeuille personnel,
 *     qui se trade toujours
 */
public record TradingAccount(
        UUID portfolioId,
        String referenceCurrency,
        BigDecimal cash,
        Map<String, BigDecimal> openQuantities,
        TradingWindow tradingWindow) {

    public TradingAccount {
        openQuantities = Map.copyOf(openQuantities);
    }

    /** Un ordre peut-il se passer à cet instant ? Toujours, sauf hors de la fenêtre d'un concours. */
    public boolean isTradingOpenAt(Instant moment) {
        return tradingWindow == null || tradingWindow.contains(moment);
    }

    public Optional<TradingWindow> window() {
        return Optional.ofNullable(tradingWindow);
    }

    public BigDecimal heldQuantity(String symbol) {
        return openQuantities.getOrDefault(symbol, BigDecimal.ZERO);
    }
}
