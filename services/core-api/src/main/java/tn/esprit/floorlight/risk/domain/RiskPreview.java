package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;

/**
 * Feu de risque d'une position imaginaire, pour la démonstration de la page d'accueil (ADR-015 D3) :
 * une action de démonstration achetée dans un portefeuille virtuel de 100 000 USD. C'est le feu de
 * l'application ({@link CurrentRiskLight}, limites de la plateforme) ; la VaR y est paramétrique
 * (loi normale, F-RSK-12), puisqu'une position imaginaire n'a pas d'historique.
 *
 * @param positionValue quantité × prix, en USD
 * @param positionWeight part de la position dans le portefeuille virtuel
 * @param dailyVolatility volatilité annuelle / √252
 * @param valueAtRisk VaR 95 % à 1 jour, en USD (nombre positif = perte)
 * @param varRatio VaR en part de la valeur du portefeuille
 */
public record RiskPreview(
        BigDecimal positionValue,
        BigDecimal positionWeight,
        BigDecimal dailyVolatility,
        BigDecimal valueAtRisk,
        BigDecimal varRatio,
        CurrentRiskLight light) {

    /** Capital du portefeuille virtuel de la démonstration. */
    public static final BigDecimal VIRTUAL_CAPITAL = new BigDecimal("100000");

    public static final String CURRENCY = "USD";

    /** Nom de la position dans les raisons du feu. */
    public static final String DEMO_SUBJECT = "Action de démonstration";

    /** Quantile à 95 % de la loi normale centrée réduite. */
    static final BigDecimal NORMAL_QUANTILE_95 = new BigDecimal("1.644854");

    static final int TRADING_DAYS_PER_YEAR = 252;

    private static final String EQUITY = "EQUITY";
    private static final int MONEY_SCALE = 2;
    private static final int RATIO_SCALE = 6;

    /** Vrai si la position tient dans le portefeuille virtuel. */
    public static boolean fitsCapital(BigDecimal quantity, BigDecimal price) {
        return quantity.multiply(price).compareTo(VIRTUAL_CAPITAL) <= 0;
    }

    /**
     * @throws IllegalArgumentException si la position dépasse le capital virtuel, ou si une donnée
     *     est négative
     */
    public static RiskPreview of(BigDecimal quantity, BigDecimal price, BigDecimal annualVolatility) {
        if (quantity.signum() < 0 || price.signum() <= 0 || annualVolatility.signum() < 0) {
            throw new IllegalArgumentException("quantité, prix et volatilité positifs attendus");
        }
        if (!fitsCapital(quantity, price)) {
            throw new IllegalArgumentException("la position dépasse le capital virtuel");
        }
        BigDecimal value = quantity.multiply(price).setScale(MONEY_SCALE, RoundingMode.HALF_EVEN);
        BigDecimal weight = value.divide(VIRTUAL_CAPITAL, RATIO_SCALE, RoundingMode.HALF_EVEN);
        BigDecimal dailyVolatility = annualVolatility.divide(
                BigDecimal.valueOf(TRADING_DAYS_PER_YEAR).sqrt(MathContext.DECIMAL64),
                RATIO_SCALE + 3,
                RoundingMode.HALF_EVEN);
        BigDecimal valueAtRisk = NORMAL_QUANTILE_95
                .multiply(dailyVolatility)
                .multiply(value)
                .setScale(MONEY_SCALE, RoundingMode.HALF_EVEN);
        BigDecimal varRatio = valueAtRisk.divide(VIRTUAL_CAPITAL, RATIO_SCALE, RoundingMode.HALF_EVEN);
        List<Composition.Holding> holdings = quantity.signum() == 0
                ? List.of()
                : List.of(new Composition.Holding(DEMO_SUBJECT, EQUITY, CURRENCY, quantity, value));
        Composition composition = new Composition(CURRENCY, VIRTUAL_CAPITAL.subtract(value), holdings);
        CurrentRiskLight light = CurrentRiskLight.of(composition, DefaultRiskLimits.RULES, Optional.of(varRatio));
        return new RiskPreview(value, weight, dailyVolatility, valueAtRisk, varRatio, light);
    }
}
