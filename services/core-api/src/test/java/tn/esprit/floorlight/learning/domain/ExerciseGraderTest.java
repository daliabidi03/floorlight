package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.LearnerActivity.OrderFact;
import tn.esprit.floorlight.learning.domain.LearnerActivity.PositionFact;
import tn.esprit.floorlight.learning.domain.LearnerActivity.ProtectionFact;

/** Correction des exercices (FOR-03) sur des comptes construits à la main. */
class ExerciseGraderTest {

    private static final UUID PORTFOLIO = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OTHER_PORTFOLIO = UUID.fromString("00000000-0000-0000-0000-000000000002");
    private static final SimulatorLink TRADE = new SimulatorLink("Trader", "/trade?symbol=KO");
    private static final Instant NOW = Instant.parse("2026-11-02T10:00:00Z");

    private static Exercise exercise(
            ExerciseCheck check, Map<String, BigDecimal> parameters, LessonAssetClass assetClass) {
        return new Exercise("exercice", "lecon", "Titre", "Consigne.", check, parameters, assetClass, TRADE);
    }

    private static OrderFact order(
            String symbol, String side, String type, String status, String filled, String limit, String waitReason) {
        return new OrderFact(
                PORTFOLIO,
                symbol,
                side,
                type,
                status,
                new BigDecimal("10"),
                new BigDecimal(filled),
                limit == null ? null : new BigDecimal(limit),
                waitReason,
                NOW);
    }

    private static PositionFact position(
            UUID portfolio, String symbol, String assetClass, String quantity, String average) {
        return new PositionFact(portfolio, symbol, assetClass, new BigDecimal(quantity), new BigDecimal(average));
    }

    private static LearnerActivity activity(
            List<OrderFact> orders, List<ProtectionFact> protections, List<PositionFact> positions) {
        return new LearnerActivity(orders, protections, positions, Map.of("KO", new BigDecimal("71.23")));
    }

    private static LearnerActivity empty() {
        return activity(List.of(), List.of(), List.of());
    }

    @Nested
    class Orders {

        private final Exercise marketBuy = exercise(ExerciseCheck.MARKET_BUY_FILLED, Map.of(), null);
        private final Exercise limitBuy =
                exercise(ExerciseCheck.LIMIT_BUY_WAITING, Map.of("minDistancePercent", BigDecimal.ONE), null);

        @Test
        void anExecutedMarketBuyPassesAPendingOneWaitsForTheOpening() {
            ExerciseResult done = ExerciseGrader.grade(
                    marketBuy,
                    activity(List.of(order("KO", "BUY", "MARKET", "FILLED", "5", null, null)), List.of(), List.of()));
            ExerciseResult closed = ExerciseGrader.grade(
                    marketBuy,
                    activity(
                            List.of(order("KO", "BUY", "MARKET", "PENDING", "0", null, "MARKET_CLOSED")),
                            List.of(),
                            List.of()));

            assertThat(done.isPassed()).isTrue();
            assertThat(done.explanation()).contains("5 KO");
            assertThat(closed.isPassed()).isFalse();
            assertThat(closed.explanation()).contains("attend l'ouverture");
            assertThat(ExerciseGrader.grade(marketBuy, empty()).explanation()).contains("Aucun achat au marché");
        }

        @Test
        void aLimitBuyMustWaitAtLeastOnePercentBelowTheLastPrice() {
            // Dernier cours 71,23 : une limite à 70 est 1,7 % dessous, une limite à 71 n'est qu'à 0,3 %
            ExerciseResult far = ExerciseGrader.grade(
                    limitBuy,
                    activity(
                            List.of(order("KO", "BUY", "LIMIT", "PENDING", "0", "70", "LIMIT_NOT_REACHED")),
                            List.of(),
                            List.of()));
            ExerciseResult near = ExerciseGrader.grade(
                    limitBuy,
                    activity(
                            List.of(order("KO", "BUY", "LIMIT", "PENDING", "0", "71", "LIMIT_NOT_REACHED")),
                            List.of(),
                            List.of()));
            ExerciseResult executed = ExerciseGrader.grade(
                    limitBuy,
                    activity(List.of(order("KO", "BUY", "LIMIT", "FILLED", "10", "72", null)), List.of(), List.of()));

            assertThat(far.isPassed()).isTrue();
            assertThat(far.explanation()).contains("1,7 % sous le dernier cours");
            assertThat(near.isPassed()).isFalse();
            assertThat(near.explanation()).contains("trop près");
            assertThat(executed.explanation()).contains("s'est exécuté tout de suite");
        }

        @Test
        void aPartialSaleKeepsPartOfThePosition() {
            Exercise partial = exercise(ExerciseCheck.PARTIAL_SALE, Map.of(), null);
            OrderFact sale = order("KO", "SELL", "MARKET", "FILLED", "4", null, null);

            ExerciseResult kept = ExerciseGrader.grade(
                    partial,
                    activity(List.of(sale), List.of(), List.of(position(PORTFOLIO, "KO", "EQUITY", "6", "70"))));
            ExerciseResult soldAll = ExerciseGrader.grade(partial, activity(List.of(sale), List.of(), List.of()));

            assertThat(kept.isPassed()).isTrue();
            assertThat(kept.explanation()).contains("vendu 4 KO et en gardez 6");
            assertThat(soldAll.isPassed()).isFalse();
            assertThat(soldAll.explanation()).contains("toute la position KO");
        }
    }

    @Nested
    class Protections {

        private final PositionFact koAt40 = position(PORTFOLIO, "KO", "EQUITY", "50", "40");

        private ProtectionFact protection(String stopLoss, String takeProfit, String trailing) {
            return new ProtectionFact(
                    PORTFOLIO,
                    "KO",
                    stopLoss == null ? null : new BigDecimal(stopLoss),
                    takeProfit == null ? null : new BigDecimal(takeProfit),
                    trailing == null ? null : new BigDecimal(trailing));
        }

        @Test
        void aStopLossBetweenFourAndSixPercentBelowTheAveragePricePasses() {
            Exercise stopLoss = exercise(
                    ExerciseCheck.STOP_LOSS_BETWEEN,
                    Map.of("minPercent", new BigDecimal("4"), "maxPercent", new BigDecimal("6")),
                    null);

            // Prix moyen 40 : 38 est à 5 % dessous, 39 à 2,5 %
            ExerciseResult atFive = ExerciseGrader.grade(
                    stopLoss, activity(List.of(), List.of(protection("38", null, null)), List.of(koAt40)));
            ExerciseResult tooClose = ExerciseGrader.grade(
                    stopLoss, activity(List.of(), List.of(protection("39", null, null)), List.of(koAt40)));

            assertThat(atFive.isPassed()).isTrue();
            assertThat(atFive.explanation()).contains("5,0 % sous votre prix moyen d'achat (40)");
            assertThat(tooClose.isPassed()).isFalse();
            assertThat(tooClose.explanation()).contains("2,5 %").contains("entre 4 % et 6 %");
        }

        @Test
        void theTargetMustBeAtLeastTwiceAsFarAsTheStop() {
            Exercise ratio = exercise(ExerciseCheck.REWARD_TO_RISK, Map.of("minRatio", new BigDecimal("2")), null);

            // Prix moyen 40, stop 38 (risque 2) : objectif 44 → 2 fois ; objectif 42 → 1 fois
            ExerciseResult twice = ExerciseGrader.grade(
                    ratio, activity(List.of(), List.of(protection("38", "44", null)), List.of(koAt40)));
            ExerciseResult once = ExerciseGrader.grade(
                    ratio, activity(List.of(), List.of(protection("38", "42", null)), List.of(koAt40)));

            assertThat(twice.isPassed()).isTrue();
            assertThat(twice.explanation()).contains("2,0 fois");
            assertThat(once.isPassed()).isFalse();
            assertThat(once.explanation()).contains("1,0 fois");
        }

        @Test
        void aTrailingStopBetweenThreeAndTenPercentPasses() {
            Exercise trailing = exercise(
                    ExerciseCheck.TRAILING_STOP_BETWEEN,
                    Map.of("minPercent", new BigDecimal("3"), "maxPercent", new BigDecimal("10")),
                    null);

            assertThat(ExerciseGrader.grade(
                                    trailing,
                                    activity(List.of(), List.of(protection(null, null, "0.05")), List.of(koAt40)))
                            .isPassed())
                    .isTrue();
            assertThat(ExerciseGrader.grade(
                                    trailing,
                                    activity(List.of(), List.of(protection(null, null, "0.20")), List.of(koAt40)))
                            .explanation())
                    .contains("20,0 %");
        }
    }

    @Nested
    class Holdings {

        @Test
        void threeAssetClassesMustBeInTheSamePortfolio() {
            Exercise diversify =
                    exercise(ExerciseCheck.ASSET_CLASSES_IN_ONE_PORTFOLIO, Map.of("count", new BigDecimal("3")), null);
            List<PositionFact> spread = List.of(
                    position(PORTFOLIO, "KO", "EQUITY", "1", "70"),
                    position(PORTFOLIO, "GC", "COMMODITY", "1", "2000"),
                    position(OTHER_PORTFOLIO, "EURUSD", "FOREX", "1000", "1.1"));
            List<PositionFact> together = List.of(
                    position(PORTFOLIO, "KO", "EQUITY", "1", "70"),
                    position(PORTFOLIO, "GC", "COMMODITY", "1", "2000"),
                    position(PORTFOLIO, "EURUSD", "FOREX", "1000", "1.1"));

            assertThat(ExerciseGrader.grade(diversify, activity(List.of(), List.of(), spread))
                            .explanation())
                    .contains("compte 2 classes");
            assertThat(ExerciseGrader.grade(diversify, activity(List.of(), List.of(), together))
                            .isPassed())
                    .isTrue();
        }

        @Test
        void holdingABondPassesTheBondExercise() {
            Exercise bond = exercise(ExerciseCheck.HOLD_ASSET_CLASS, Map.of(), LessonAssetClass.BOND);

            assertThat(ExerciseGrader.grade(
                                    bond,
                                    activity(
                                            List.of(),
                                            List.of(),
                                            List.of(position(PORTFOLIO, "UST-2028", "BOND", "2", "98"))))
                            .explanation())
                    .contains("une obligation, UST-2028");
            assertThat(ExerciseGrader.grade(bond, empty()).explanation()).contains("pas encore une obligation");
        }

        @Test
        void anExerciseNamesItsThresholdsAndOnlyAnAssetClassExerciseHasAClass() {
            assertThatThrownBy(
                            () -> exercise(ExerciseCheck.STOP_LOSS_BETWEEN, Map.of("minPercent", BigDecimal.ONE), null))
                    .hasMessageContaining("[maxPercent]");
            assertThatThrownBy(() -> exercise(ExerciseCheck.HOLD_ASSET_CLASS, Map.of(), null))
                    .hasMessageContaining("classe d'actifs attendue");
        }
    }
}
