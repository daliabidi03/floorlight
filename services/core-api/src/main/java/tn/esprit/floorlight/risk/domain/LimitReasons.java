package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Currency;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Les raisons du feu de risque, en langage simple (RSK-01) : d'abord ce qui bloque, puis les
 * limites les plus sollicitées. Chiffres écrits à la française.
 */
final class LimitReasons {

    static final Map<String, String> ASSET_CLASS_NAMES = Map.of(
            "EQUITY", "Actions",
            "BOND", "Obligations",
            "COMMODITY", "Matières premières",
            "FOREX", "Devises");

    /** La VaR des limites : historique, 95 % à 1 jour (F-RSK-02). */
    static final BigDecimal VAR_CONFIDENCE = new BigDecimal("0.95");

    private LimitReasons() {}

    static List<String> reasons(
            Composition before, TradeIntent trade, List<LimitUsage> usages, Optional<BigDecimal> shortfall, int count) {
        List<String> reasons = new ArrayList<>();
        shortfall.ifPresent(missing -> reasons.add("Liquidités insuffisantes : l'ordre coûterait environ "
                + amount(trade.amount(), before.referenceCurrency()) + ", il reste "
                + amount(before.cash(), before.referenceCurrency()) + "."));
        Stream.concat(
                        usages.stream().filter(LimitUsage::isBlocking),
                        usages.stream().filter(usage -> !usage.isBlocking()))
                .map(LimitReasons::sentence)
                .forEach(reasons::add);
        return reasons.stream().limit(count).toList();
    }

    /**
     * « KO : 30,0 % → 45,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % : l'ordre passe,
     * il serait bloqué au-delà de 60 %. » Les deux seuils sont dits en langage simple (ADR-012 D21).
     */
    static String sentence(LimitUsage usage) {
        String subject = usage.subject().orElse("");
        String measure = switch (usage.kind()) {
            case MAX_POSITION_WEIGHT -> subject + " : " + shareChange(usage) + " du portefeuille";
            case MAX_ASSET_CLASS_WEIGHT ->
                ASSET_CLASS_NAMES.getOrDefault(subject, subject) + " : " + shareChange(usage) + " du portefeuille";
            case MAX_CURRENCY_WEIGHT -> "Exposition en " + subject + " : " + shareChange(usage) + " du portefeuille";
            case MAX_SECTOR_WEIGHT -> "Secteur " + subject + " : " + shareChange(usage) + " du portefeuille";
            case MAX_ZONE_WEIGHT -> "Zone " + subject + " : " + shareChange(usage) + " du portefeuille";
            case MAX_DAILY_VAR ->
                "VaR " + NumberText.percent(VAR_CONFIDENCE, 0) + " à 1 jour : "
                        + NumberText.percent(usage.before(), 2) + " → "
                        + NumberText.percent(usage.after(), 2) + " de la valeur";
        };
        LimitLevels levels = usage.levels();
        Optional<String> blockingAt = levels.blockingThreshold().map(NumberText::compactPercent);
        Optional<String> warningAt = levels.warningThreshold().map(NumberText::compactPercent);
        if (usage.isBlocking()) {
            return "Bloqué : " + measure + ", au-delà du seuil de blocage de " + blockingAt.orElseThrow() + ".";
        }
        return switch (usage.levelAfter()) {
            case BLOCKING ->
                measure + ", encore au-delà du seuil de blocage de " + blockingAt.orElseThrow()
                        + " : l'ordre passe, car il réduit cette part.";
            case WARNING ->
                "Avertissement : " + measure + ", au-delà du seuil d'avertissement de " + warningAt.orElseThrow()
                        + " : l'ordre passe"
                        + blockingAt
                                .map(at -> ", il serait bloqué au-delà de " + at + ".")
                                .orElse(".");
            case BELOW -> measure + " (" + thresholds(warningAt, blockingAt) + ").";
        };
    }

    /**
     * Une limite du portefeuille tel qu'il est (CurrentRiskLight) : « Avertissement : KO : 45,0 % du
     * portefeuille, au-delà du seuil d'avertissement de 40 % ; un achat qui l'augmente serait bloqué
     * au-delà de 60 %. »
     */
    static String currentSentence(LimitUsage usage) {
        String subject = usage.subject().orElse("");
        String share = NumberText.percent(usage.after(), 1);
        String measure = switch (usage.kind()) {
            case MAX_POSITION_WEIGHT -> subject + " : " + share + " du portefeuille";
            case MAX_ASSET_CLASS_WEIGHT ->
                ASSET_CLASS_NAMES.getOrDefault(subject, subject) + " : " + share + " du portefeuille";
            case MAX_CURRENCY_WEIGHT -> "Exposition en " + subject + " : " + share + " du portefeuille";
            case MAX_SECTOR_WEIGHT -> "Secteur " + subject + " : " + share + " du portefeuille";
            case MAX_ZONE_WEIGHT -> "Zone " + subject + " : " + share + " du portefeuille";
            case MAX_DAILY_VAR ->
                "VaR " + NumberText.percent(VAR_CONFIDENCE, 0) + " à 1 jour : " + NumberText.percent(usage.after(), 2)
                        + " de la valeur";
        };
        LimitLevels levels = usage.levels();
        Optional<String> blockingAt = levels.blockingThreshold().map(NumberText::compactPercent);
        Optional<String> warningAt = levels.warningThreshold().map(NumberText::compactPercent);
        return switch (usage.levelAfter()) {
            case BLOCKING ->
                "Au-delà du seuil de blocage : " + measure + ", plus de " + blockingAt.orElseThrow()
                        + " : un ordre qui l'augmente est bloqué, un ordre qui la réduit passe.";
            case WARNING ->
                "Avertissement : " + measure + ", au-delà du seuil d'avertissement de " + warningAt.orElseThrow()
                        + blockingAt
                                .map(at -> " ; un ordre qui l'augmente serait bloqué au-delà de " + at + ".")
                                .orElse(".");
            case BELOW -> {
                String thresholds = thresholds(warningAt, blockingAt);
                yield thresholds.isEmpty() ? measure + " (aucun seuil)." : measure + " (" + thresholds + ").";
            }
        };
    }

    private static String shareChange(LimitUsage usage) {
        return NumberText.percent(usage.before(), 1) + " → " + NumberText.percent(usage.after(), 1);
    }

    /** « avertissement au-delà de 40 %, blocage au-delà de 60 % ». */
    private static String thresholds(Optional<String> warningAt, Optional<String> blockingAt) {
        return Stream.of(
                        warningAt.map(at -> "avertissement au-delà de " + at),
                        blockingAt.map(at -> "blocage au-delà de " + at))
                .flatMap(Optional::stream)
                .collect(Collectors.joining(", "));
    }

    private static String amount(BigDecimal value, String currency) {
        int decimals = Currency.getInstance(currency).getDefaultFractionDigits();
        return NumberText.of(value.setScale(decimals, RoundingMode.HALF_EVEN)) + " " + currency;
    }
}
