package tn.esprit.floorlight.commandcenter.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.commandcenter.domain.TriggerProximity.Trigger;

/** Un seuil près du dernier cours (F-DSH-02), calculé à la main. */
class TriggerProximityTest {

    @Test
    void theDistanceIsTheGapToTheLastPriceInShareOfIt() {
        // |301,04 - 294,71| / 301,04 = 6,33 / 301,04 = 0,0210271...
        assertThat(TriggerProximity.distanceRatio(new BigDecimal("294.71"), new BigDecimal("301.04")))
                .hasValueSatisfying(distance -> assertThat(distance.doubleValue())
                        .isCloseTo(0.0210271, org.assertj.core.data.Offset.offset(1e-6)));
    }

    @Test
    void atThreePercentOrLessTheTriggerEntersTheRadar() {
        assertThat(TriggerProximity.near(
                        "AAPL",
                        Trigger.STOP_LOSS,
                        Optional.empty(),
                        Optional.empty(),
                        new BigDecimal("97"),
                        new BigDecimal("100")))
                .isPresent();
        assertThat(TriggerProximity.near(
                        "AAPL",
                        Trigger.LIMIT,
                        Optional.of("BUY"),
                        Optional.of(BigDecimal.TEN),
                        new BigDecimal("96.99"),
                        new BigDecimal("100")))
                .isEmpty();
        // Un seuil au-dessus du cours (prise de bénéfice) compte de même
        assertThat(TriggerProximity.near(
                        "AAPL",
                        Trigger.TAKE_PROFIT,
                        Optional.empty(),
                        Optional.empty(),
                        new BigDecimal("102.5"),
                        new BigDecimal("100")))
                .hasValueSatisfying(near -> assertThat(near.distanceRatio()).isEqualTo(0.025));
    }

    @Test
    void noDistanceWithoutAPositiveLastPrice() {
        assertThat(TriggerProximity.distanceRatio(BigDecimal.ONE, BigDecimal.ZERO))
                .isEmpty();
    }
}
