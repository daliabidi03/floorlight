package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Évalue un ordre envisagé face aux limites du portefeuille (RSK-01, docs/formules.md F-RSK-11) :
 *
 * <ul>
 *   <li>chaque limite concernée (l'instrument, sa classe, sa devise d'exposition si elle est
 *       étrangère, la VaR) est mesurée avant et après l'ordre ;
 *   <li>score = le plus fort score d'une limite après l'ordre (60 au seuil d'avertissement, 100 au
 *       seuil de blocage, LimitLevels#score) ; 100 si les liquidités manquent ;
 *   <li>feu vert sous 60, orange de 60 à 99, rouge à 100 ou si l'ordre est bloqué : orange dès le
 *       seuil d'avertissement, rouge au seuil de blocage.
 * </ul>
 */
public final class PreTradeEvaluation {

    static final int MAX_SCORE = 100;
    static final int ORANGE_FROM = 60;
    static final int REASON_COUNT = 3;

    private PreTradeEvaluation() {}

    public static PreTradeAssessment evaluate(
            Composition before, TradeIntent trade, List<LimitRule> rules, Optional<VarChange> var) {
        return evaluate(before, trade, rules, var, List.of());
    }

    /**
     * Avec les règles de diversification (EXT-144) : la part du secteur et de la zone de
     * l'instrument, avant et après, mesurées par market-engine.
     */
    public static PreTradeAssessment evaluate(
            Composition before,
            TradeIntent trade,
            List<LimitRule> rules,
            Optional<VarChange> var,
            List<ConcentrationChange> concentrations) {
        Composition after = before.after(trade);
        List<LimitUsage> usages = new ArrayList<>();
        usages.add(usage(
                rules,
                RiskLimitKind.MAX_POSITION_WEIGHT,
                trade.symbol(),
                before.positionWeight(trade.symbol()),
                after.positionWeight(trade.symbol())));
        usages.add(usage(
                rules,
                RiskLimitKind.MAX_ASSET_CLASS_WEIGHT,
                trade.assetClass(),
                before.assetClassWeight(trade.assetClass()),
                after.assetClassWeight(trade.assetClass())));
        if (!trade.exposureCurrency().equals(before.referenceCurrency())) {
            usages.add(usage(
                    rules,
                    RiskLimitKind.MAX_CURRENCY_WEIGHT,
                    trade.exposureCurrency(),
                    before.currencyWeight(trade.exposureCurrency()),
                    after.currencyWeight(trade.exposureCurrency())));
        }
        for (ConcentrationChange concentration : concentrations) {
            usages.add(new LimitUsage(
                    DefaultRiskLimits.levelsFor(rules, concentration.kind(), concentration.key()),
                    Optional.of(concentration.label()),
                    concentration.before(),
                    concentration.after()));
        }
        var.ifPresent(change -> usages.add(new LimitUsage(
                DefaultRiskLimits.levelsFor(rules, RiskLimitKind.MAX_DAILY_VAR, ""),
                Optional.empty(),
                change.beforeRatio(),
                change.afterRatio())));
        usages.sort(Comparator.comparingInt(LimitUsage::scoreAfter).reversed());

        Optional<BigDecimal> shortfall = trade.isBuy() && trade.amount().compareTo(before.cash()) > 0
                ? Optional.of(trade.amount().subtract(before.cash()))
                : Optional.empty();
        boolean isBlocked = shortfall.isPresent() || usages.stream().anyMatch(LimitUsage::isBlocking);
        int score = shortfall.isPresent() ? MAX_SCORE : score(usages);
        RiskLight light = isBlocked || score >= MAX_SCORE
                ? RiskLight.RED
                : score >= ORANGE_FROM ? RiskLight.ORANGE : RiskLight.GREEN;
        return new PreTradeAssessment(
                score,
                light,
                isBlocked,
                usages,
                LimitReasons.reasons(before, trade, usages, shortfall, REASON_COUNT),
                trade,
                before,
                after,
                var,
                shortfall);
    }

    private static LimitUsage usage(
            List<LimitRule> rules, RiskLimitKind kind, String subject, BigDecimal before, BigDecimal after) {
        return new LimitUsage(DefaultRiskLimits.levelsFor(rules, kind, subject), Optional.of(subject), before, after);
    }

    private static int score(List<LimitUsage> usages) {
        return Math.min(
                MAX_SCORE,
                usages.stream().mapToInt(LimitUsage::scoreAfter).max().orElse(0));
    }
}
