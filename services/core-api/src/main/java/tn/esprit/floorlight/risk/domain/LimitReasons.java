package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Currency;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Les raisons du feu de risque, en langage simple (RSK-01) : d'abord ce qui bloque, puis les
 * limites les plus sollicitées. Chiffres écrits à la française.
 */
final class LimitReasons {

    private static final Map<String, String> ASSET_CLASS_NAMES = Map.of(
            "EQUITY", "Actions",
            "BOND", "Obligations",
            "COMMODITY", "Matières premières",
            "FOREX", "Devises");

    /** La VaR des limites : historique, 95 % à 1 jour (F-RSK-02). */
    private static final BigDecimal VAR_CONFIDENCE = new BigDecimal("0.95");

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

    static String sentence(LimitUsage usage) {
        String limit = " (limite " + NumberText.percent(usage.rule().threshold(), 0) + ", "
                + (usage.rule().severity() == LimitSeverity.BLOCK ? "bloquante" : "alerte") + ")";
        String subject = usage.subject().orElse("");
        String change = NumberText.percent(usage.before(), 1) + " → " + NumberText.percent(usage.after(), 1);
        String prefix = usage.isBlocking() ? "Bloqué : " : "";
        return prefix
                + switch (usage.rule().kind()) {
                    case MAX_POSITION_WEIGHT -> subject + " : " + change + " du portefeuille" + limit + ".";
                    case MAX_ASSET_CLASS_WEIGHT ->
                        ASSET_CLASS_NAMES.getOrDefault(subject, subject) + " : " + change + " du portefeuille" + limit
                                + ".";
                    case MAX_CURRENCY_WEIGHT ->
                        "Exposition en " + subject + " : " + change + " du portefeuille" + limit + ".";
                    case MAX_DAILY_VAR ->
                        "VaR " + NumberText.percent(VAR_CONFIDENCE, 0) + " à 1 jour : "
                                + NumberText.percent(usage.before(), 2) + " → "
                                + NumberText.percent(usage.after(), 2) + " de la valeur" + limit + ".";
                };
    }

    private static String amount(BigDecimal value, String currency) {
        int decimals = Currency.getInstance(currency).getDefaultFractionDigits();
        return NumberText.of(value.setScale(decimals, RoundingMode.HALF_EVEN)) + " " + currency;
    }
}
