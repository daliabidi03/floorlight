package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Répartition des clients par rendement (ADM-11, F-ADM-01) : huit tranches, de « moins de −20 % »
 * à « 20 % et plus » ; un rendement nul tombe dans la tranche 0 à 5 %.
 */
public final class PerformanceDistribution {

    /** Bornes des tranches, en ratio (−0,20 = −20 %). */
    static final List<BigDecimal> BOUNDS = List.of(
            new BigDecimal("-0.20"),
            new BigDecimal("-0.10"),
            new BigDecimal("-0.05"),
            BigDecimal.ZERO,
            new BigDecimal("0.05"),
            new BigDecimal("0.10"),
            new BigDecimal("0.20"));

    private PerformanceDistribution() {}

    public static List<PerformanceBucket> of(List<BigDecimal> returns) {
        long[] counts = new long[BOUNDS.size() + 1];
        for (BigDecimal ratio : returns) {
            counts[bucketOf(ratio)]++;
        }
        List<PerformanceBucket> buckets = new ArrayList<>();
        for (int index = 0; index < counts.length; index++) {
            BigDecimal from = index == 0 ? null : BOUNDS.get(index - 1);
            BigDecimal to = index == BOUNDS.size() ? null : BOUNDS.get(index);
            buckets.add(new PerformanceBucket(from, to, counts[index]));
        }
        return buckets;
    }

    /** Indice de la tranche : le nombre de bornes inférieures ou égales au rendement. */
    private static int bucketOf(BigDecimal ratio) {
        int index = 0;
        while (index < BOUNDS.size() && ratio.compareTo(BOUNDS.get(index)) >= 0) {
            index++;
        }
        return index;
    }
}
