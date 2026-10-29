package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Stream;

/**
 * Feu de risque du portefeuille tel qu'il est, sans ordre (RSK-01, docs/formules.md F-RSK-11,
 * ADR-013 D7) : les limites du feu d'un ordre, mesurées sur la composition du moment. Chaque
 * instrument détenu, chaque classe d'actifs, chaque devise étrangère, et la VaR si market-engine a pu
 * la mesurer. Même score (le plus fort d'une limite : 60 au seuil d'avertissement, 100 au seuil de
 * blocage) et mêmes couleurs : vert sous 60, orange de 60 à 99, rouge à 100.
 *
 * @param usages chaque limite mesurée, de la plus sollicitée à la moins sollicitée ; la part avant et
 *     après est la même, celle du moment
 * @param reasons les trois limites les plus sollicitées, en langage simple
 * @param isVarMeasured faux si la VaR n'a pas pu être mesurée (historique trop court, service
 *     indisponible) : le feu ne juge alors que les parts
 */
public record CurrentRiskLight(
        int score, RiskLight light, List<LimitUsage> usages, List<String> reasons, boolean isVarMeasured) {

    public CurrentRiskLight {
        usages = List.copyOf(usages);
        reasons = List.copyOf(reasons);
    }

    /**
     * @param varRatio VaR historique 95 % à 1 jour en part de la valeur ; vide si elle n'a pas pu être
     *     mesurée
     */
    public static CurrentRiskLight of(Composition current, List<LimitRule> rules, Optional<BigDecimal> varRatio) {
        List<LimitUsage> usages = new ArrayList<>();
        held(current, Composition.Holding::symbol)
                .forEach(symbol -> usages.add(
                        usage(rules, RiskLimitKind.MAX_POSITION_WEIGHT, symbol, current.positionWeight(symbol))));
        held(current, Composition.Holding::assetClass)
                .forEach(assetClass -> usages.add(usage(
                        rules,
                        RiskLimitKind.MAX_ASSET_CLASS_WEIGHT,
                        assetClass,
                        current.assetClassWeight(assetClass))));
        held(current, Composition.Holding::exposureCurrency)
                .filter(currency -> !currency.equals(current.referenceCurrency()))
                .forEach(currency -> usages.add(
                        usage(rules, RiskLimitKind.MAX_CURRENCY_WEIGHT, currency, current.currencyWeight(currency))));
        varRatio.ifPresent(ratio -> usages.add(new LimitUsage(
                DefaultRiskLimits.levelsFor(rules, RiskLimitKind.MAX_DAILY_VAR, ""), Optional.empty(), ratio, ratio)));
        usages.sort(Comparator.comparingInt(LimitUsage::scoreAfter).reversed());

        int score = Math.min(
                PreTradeEvaluation.MAX_SCORE,
                usages.stream().mapToInt(LimitUsage::scoreAfter).max().orElse(0));
        RiskLight light = score >= PreTradeEvaluation.MAX_SCORE
                ? RiskLight.RED
                : score >= PreTradeEvaluation.ORANGE_FROM ? RiskLight.ORANGE : RiskLight.GREEN;
        List<String> reasons = usages.stream()
                .limit(PreTradeEvaluation.REASON_COUNT)
                .map(LimitReasons::currentSentence)
                .toList();
        return new CurrentRiskLight(score, light, usages, reasons, varRatio.isPresent());
    }

    /** Les valeurs distinctes d'un attribut des positions, dans l'ordre des positions. */
    private static Stream<String> held(Composition current, Function<Composition.Holding, String> attribute) {
        return current.holdings().stream().map(attribute).distinct();
    }

    private static LimitUsage usage(List<LimitRule> rules, RiskLimitKind kind, String subject, BigDecimal share) {
        return new LimitUsage(DefaultRiskLimits.levelsFor(rules, kind, subject), Optional.of(subject), share, share);
    }
}
