package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Composition valorisée d'un portefeuille, dans sa devise de référence.
 *
 * @param referenceCurrency devise du portefeuille (ISO 4217)
 * @param isValuationComplete faux si un cours ou un taux manque : la position compte alors pour sa
 *     base de coût
 * @param resetAt dernière réinitialisation : ce qui précède appartient à une autre partie
 */
public record HoldingsSnapshot(
        UUID portfolioId,
        String referenceCurrency,
        BigDecimal cash,
        List<Holding> holdings,
        boolean isValuationComplete,
        Optional<Instant> resetAt) {

    private static final String FOREX = "FOREX";
    private static final int CURRENCY_CODE_LENGTH = 3;

    public HoldingsSnapshot {
        holdings = List.copyOf(holdings);
    }

    /** Liquidités plus la valeur de chaque position. */
    public BigDecimal totalValue() {
        return holdings.stream().map(Holding::value).reduce(cash, BigDecimal::add);
    }

    /**
     * Devise à laquelle un instrument expose le portefeuille (F-TRD-10) : celle des prix, sauf pour
     * une paire de devises, où l'on détient la devise de base (acheter EUR/USD, c'est détenir des
     * euros). Une paire du catalogue s'écrit avec ses deux codes ISO 4217 accolés.
     */
    public static String exposureCurrencyOf(String symbol, String assetClass, String currency) {
        return FOREX.equals(assetClass) ? symbol.substring(0, CURRENCY_CODE_LENGTH) : currency;
    }

    /**
     * Une position ouverte.
     *
     * @param exposureCurrency devise à laquelle elle expose le portefeuille
     * @param value quantité × dernier cours × taux du moment, dans la devise du portefeuille
     */
    public record Holding(
            String symbol, String assetClass, String exposureCurrency, BigDecimal quantity, BigDecimal value) {}
}
