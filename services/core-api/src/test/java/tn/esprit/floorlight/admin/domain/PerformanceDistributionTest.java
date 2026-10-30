package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Répartition des clients par rendement : huit tranches, borne basse comprise (ADM-11). */
class PerformanceDistributionTest {

    private static List<Long> countsOf(String... ratios) {
        return PerformanceDistribution.of(
                        List.of(ratios).stream().map(BigDecimal::new).toList())
                .stream()
                .map(PerformanceBucket::clients)
                .toList();
    }

    @Test
    void eachReturnFallsInTheBucketWhoseLowerBoundItReaches() {
        // −25 % ; −20 % (borne basse de la 2e) ; −5,01 % (3e, de −10 à −5 %) ; 0 et +4,99 % (5e, de 0
        // à 5 %) ; +20 % (dernière)
        assertThat(countsOf("-0.25", "-0.20", "-0.0501", "0", "0.0499", "0.20"))
                .containsExactly(1L, 1L, 1L, 0L, 2L, 0L, 0L, 1L);
    }

    @Test
    void theFirstAndLastBucketsAreOpen() {
        List<PerformanceBucket> buckets = PerformanceDistribution.of(List.of());

        assertThat(buckets).hasSize(8);
        assertThat(buckets.getFirst().from()).isNull();
        assertThat(buckets.getFirst().to()).isEqualByComparingTo("-0.20");
        assertThat(buckets.getLast().from()).isEqualByComparingTo("0.20");
        assertThat(buckets.getLast().to()).isNull();
        assertThat(buckets).allSatisfy(bucket -> assertThat(bucket.clients()).isZero());
    }
}
