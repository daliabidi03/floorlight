package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import tn.esprit.floorlight.risk.domain.RiskReport.Diversification;
import tn.esprit.floorlight.risk.domain.RiskReport.DiversificationLevel;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Alertes et suggestions de diversification (RSK-03), en langage simple, de la plus utile à la
 * moins utile ; trois au plus. Seuils : une position au-delà de 25 % de la valeur investie, une
 * seule classe d'actifs, une corrélation moyenne au-delà de 0,6, moins de 3 positions de même
 * taille équivalentes.
 */
public final class DiversificationAdvice {

    static final double HEAVY_POSITION = 0.25;
    static final double HIGH_CORRELATION = 0.6;
    static final double FEW_POSITIONS = 3;
    static final int MAX_ADVICE = 3;

    private static final Map<String, String> ASSET_CLASS_NAMES = Map.of(
            "EQUITY", "des actions",
            "BOND", "des obligations",
            "COMMODITY", "des matières premières",
            "FOREX", "des devises");

    private DiversificationAdvice() {}

    public static List<String> of(RiskReport report) {
        List<String> advice = new ArrayList<>();
        report.diversification().ifPresent(diversification -> {
            if (diversification.level() == DiversificationLevel.LOW) {
                advice.add("Diversification faible : " + diversification.score()
                        + " sur 100. Un accident sur une seule position pèserait lourd.");
            }
            report.largestPosition()
                    .filter(largest -> largest.shareOfInvested() > HEAVY_POSITION)
                    .ifPresent(largest -> advice.add(largest.symbol() + " pèse "
                            + NumberText.percent(BigDecimal.valueOf(largest.shareOfInvested()), 0)
                            + " de vos positions : allégez-la, ou ajoutez d'autres positions."));
            onlyClass(report, diversification).ifPresent(advice::add);
            diversification
                    .averageCorrelation()
                    .filter(correlation -> correlation > HIGH_CORRELATION)
                    .ifPresent(correlation -> advice.add("Vos positions bougent ensemble (corrélation moyenne "
                            + NumberText.of(BigDecimal.valueOf(correlation).setScale(2, RoundingMode.HALF_EVEN))
                            + ") : un actif peu corrélé réduirait le risque."));
            if (diversification.effectivePositions() < FEW_POSITIONS) {
                advice.add("L'équivalent de "
                        + NumberText.of(BigDecimal.valueOf(diversification.effectivePositions())
                                .setScale(1, RoundingMode.HALF_EVEN))
                        + " positions de même taille : répartir sur davantage de positions réduit le risque"
                        + " propre à chacune.");
            }
        });
        return advice.stream().limit(MAX_ADVICE).toList();
    }

    private static Optional<String> onlyClass(RiskReport report, Diversification diversification) {
        if (diversification.assetClasses() != 1 || report.positions().isEmpty()) {
            return Optional.empty();
        }
        String assetClass = report.positions().getFirst().assetClass();
        return Optional.of("Toutes vos positions sont " + ASSET_CLASS_NAMES.getOrDefault(assetClass, assetClass)
                + " : ajoutez une autre classe d'actifs (obligations, matières premières, devises).");
    }
}
