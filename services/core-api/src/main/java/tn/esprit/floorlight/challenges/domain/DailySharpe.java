package tn.esprit.floorlight.challenges.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.OptionalDouble;

/**
 * Le ratio de Sharpe d'un participant (F-ARN-03, EXT-155) : sur ses rendements quotidiens simples,
 * tirés du dernier relevé de chaque jour, sans taux sans risque (un concours dure quelques jours ou
 * semaines), annualisé par √252. Moins de cinq rendements, ou aucune variation : pas de ratio.
 */
public final class DailySharpe {

    public static final int TRADING_DAYS_PER_YEAR = 252;
    public static final int MIN_RETURNS = 5;

    private DailySharpe() {}

    public static OptionalDouble of(List<BigDecimal> dailyValues) {
        int count = dailyValues.size() - 1;
        if (count < MIN_RETURNS) {
            return OptionalDouble.empty();
        }
        double[] returns = new double[count];
        for (int day = 0; day < count; day++) {
            double before = dailyValues.get(day).doubleValue();
            returns[day] = dailyValues.get(day + 1).doubleValue() / before - 1;
        }
        double mean = 0;
        for (double value : returns) {
            mean += value / count;
        }
        double variance = 0;
        for (double value : returns) {
            variance += (value - mean) * (value - mean) / (count - 1);
        }
        double deviation = Math.sqrt(variance);
        return deviation == 0
                ? OptionalDouble.empty()
                : OptionalDouble.of(mean / deviation * Math.sqrt(TRADING_DAYS_PER_YEAR));
    }
}
