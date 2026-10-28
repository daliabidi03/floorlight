package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;

/**
 * Un ordre envisagé, mesuré avant d'être passé (RSK-01).
 *
 * @param amount quantité × prix × taux du moment, dans la devise du portefeuille
 */
public record TradeIntent(
        String symbol,
        String assetClass,
        String exposureCurrency,
        boolean isBuy,
        BigDecimal quantity,
        BigDecimal amount) {}
