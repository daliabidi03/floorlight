package tn.esprit.floorlight.challenges.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.util.List;

/**
 * Le résultat d'un portefeuille de concours (F-ARN-01, ADR-026 D2) : rendement total, drawdown
 * maximal depuis le capital de départ, et score ajusté au risque = rendement − ½ × drawdown.
 *
 * @param totalReturn dernière valeur / capital − 1 (0,12 = +12 %)
 * @param maxDrawdown plus forte baisse depuis un plus haut, positive (0,08 = 8 %)
 */
public record Standing(double totalReturn, double maxDrawdown, double score) {

    /**
     * @param capital capital de départ du portefeuille
     * @param values valeurs relevées, dans l'ordre du temps (la dernière fait le rendement)
     */
    public static Standing of(BigDecimal capital, List<BigDecimal> values) {
        if (capital.signum() <= 0) {
            throw new IllegalArgumentException("capital positif attendu : " + capital);
        }
        BigDecimal last = values.isEmpty() ? capital : values.getLast();
        double totalReturn = last.divide(capital, MathContext.DECIMAL64).doubleValue() - 1;
        double peak = capital.doubleValue();
        double drawdown = 0;
        for (BigDecimal value : values) {
            double current = value.doubleValue();
            peak = Math.max(peak, current);
            drawdown = Math.max(drawdown, (peak - current) / peak);
        }
        return new Standing(totalReturn, drawdown, totalReturn - CompetitionRules.DRAWDOWN_WEIGHT * drawdown);
    }
}
