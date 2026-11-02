package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

/** Veille tournante bornée (ADR-012 D17), exemples calculés à la main. */
class SweepRotationTest {

    private static final List<String> FIVE = List.of("a", "b", "c", "d", "e");

    @Test
    void underTheBudgetEveryPortfolioIsWatchedAtEachPass() {
        SweepRotation.Window<String> window = SweepRotation.next(FIVE, 3, 10);

        assertThat(window.targets()).containsExactly("a", "b", "c", "d", "e");
        assertThat(window.nextStart()).isZero();
    }

    @Test
    void overTheBudgetEachPassTakesTheNextOnesAndWrapsAround() {
        // Budget 2 sur 5 : a b, puis c d, puis e a, puis b c
        SweepRotation.Window<String> first = SweepRotation.next(FIVE, 0, 2);
        SweepRotation.Window<String> second = SweepRotation.next(FIVE, first.nextStart(), 2);
        SweepRotation.Window<String> third = SweepRotation.next(FIVE, second.nextStart(), 2);
        SweepRotation.Window<String> fourth = SweepRotation.next(FIVE, third.nextStart(), 2);

        assertThat(first.targets()).containsExactly("a", "b");
        assertThat(second.targets()).containsExactly("c", "d");
        assertThat(third.targets()).containsExactly("e", "a");
        assertThat(fourth.targets()).containsExactly("b", "c");
    }

    @Test
    void aStartBeyondTheListAfterPortfoliosLeftStillFallsInside() {
        // Deux portefeuilles sur sept ont tout vendu : la position 6 devient 6 mod 5 = 1
        assertThat(SweepRotation.next(FIVE, 6, 2).targets()).containsExactly("b", "c");
    }

    @Test
    void theBudgetIsPositive() {
        assertThatThrownBy(() -> SweepRotation.next(FIVE, 0, 0)).isInstanceOf(IllegalArgumentException.class);
    }
}
