package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.RiskReport.Diversification;
import tn.esprit.floorlight.risk.domain.RiskReport.DiversificationLevel;
import tn.esprit.floorlight.risk.domain.RiskReport.LargestPosition;
import tn.esprit.floorlight.risk.domain.RiskReport.PositionRisk;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;

/** Alertes et suggestions de diversification (RSK-03), dans l'ordre d'utilité, trois au plus. */
class DiversificationAdviceTest {

    private static RiskReport reportWith(
            Diversification diversification, LargestPosition largest, String... assetClasses) {
        RiskReport empty = ScriptedRiskCalculator.emptyReport();
        List<PositionRisk> positions = Arrays.stream(assetClasses)
                .map(assetClass -> new PositionRisk(
                        "X",
                        assetClass,
                        1.0,
                        Optional.empty(),
                        Optional.empty(),
                        Optional.empty(),
                        Optional.empty(),
                        Optional.empty()))
                .toList();
        return new RiskReport(
                empty.status(),
                empty.confidence(),
                empty.horizonDays(),
                empty.observations(),
                empty.firstDay(),
                empty.lastDay(),
                empty.exposure(),
                empty.portfolio(),
                positions,
                empty.correlations(),
                empty.bonds(),
                Optional.of(diversification),
                Optional.of(largest),
                empty.benchmark(),
                empty.riskFreeRate(),
                empty.marketMode(),
                empty.sources(),
                empty.hasSyntheticHistory(),
                empty.simulations(),
                empty.seed());
    }

    private static String normalized(String text) {
        return text.replace(' ', ' ');
    }

    @Test
    void aSinglePositionGetsTheThreeMostUsefulAdvices() {
        Diversification single = new Diversification(5, DiversificationLevel.LOW, 1.0, 1, Optional.empty(), 5, 0, 0);

        List<String> advice = DiversificationAdvice.of(reportWith(single, new LargestPosition("KO", 1.0), "EQUITY"));

        assertThat(advice.stream().map(DiversificationAdviceTest::normalized))
                .containsExactly(
                        "Diversification faible : 5 sur 100. Un accident sur une seule position pèserait lourd.",
                        "KO pèse 100 % de vos positions : allégez-la, ou ajoutez d'autres positions.",
                        "Toutes vos positions sont des actions : ajoutez une autre classe d'actifs (obligations,"
                                + " matières premières, devises).");
    }

    @Test
    void positionsThatMoveTogetherAreSaid() {
        Diversification correlated =
                new Diversification(52, DiversificationLevel.MEDIUM, 4.0, 2, Optional.of(0.72), 20, 8.33, 7);

        List<String> advice =
                DiversificationAdvice.of(reportWith(correlated, new LargestPosition("KO", 0.25), "EQUITY", "BOND"));

        assertThat(advice)
                .containsExactly(
                        "Vos positions bougent ensemble (corrélation moyenne 0,72) : un actif peu corrélé réduirait le"
                                + " risque.");
    }

    @Test
    void aWellDiversifiedPortfolioGetsNoAdvice() {
        Diversification broad =
                new Diversification(85, DiversificationLevel.HIGH, 8.0, 3, Optional.of(0.1), 40, 16.67, 22.5);

        assertThat(DiversificationAdvice.of(
                        reportWith(broad, new LargestPosition("KO", 0.15), "EQUITY", "BOND", "FOREX")))
                .isEmpty();
    }
}
