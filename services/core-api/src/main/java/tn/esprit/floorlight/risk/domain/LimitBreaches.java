package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Les limites qu'une composition dépasse (RSK-04) : chaque instrument détenu, chaque classe d'actifs,
 * chaque devise étrangère, et la VaR du portefeuille si elle a pu être mesurée. Pour chacun, les seuils
 * de la cible s'il y en a, sinon ceux de la règle générale ; la limite dépassée est le seuil le plus
 * haut franchi (blocage, sinon avertissement).
 */
public final class LimitBreaches {

    private LimitBreaches() {}

    /**
     * @param varRatio VaR historique 95 % à 1 jour en part de la valeur ; vide si elle n'a pas pu être
     *     mesurée (une alerte de VaR reste alors ouverte, faute de preuve qu'elle est repassée sous le seuil)
     */
    public static LimitEvaluation of(Composition composition, List<LimitRule> rules, Optional<BigDecimal> varRatio) {
        List<LimitBreach> breaches = new ArrayList<>();
        composition.holdings().stream()
                .map(Composition.Holding::symbol)
                .distinct()
                .forEach(symbol -> check(
                        breaches,
                        rules,
                        RiskLimitKind.MAX_POSITION_WEIGHT,
                        symbol,
                        composition.positionWeight(symbol)));
        composition.holdings().stream()
                .map(Composition.Holding::assetClass)
                .distinct()
                .forEach(assetClass -> check(
                        breaches,
                        rules,
                        RiskLimitKind.MAX_ASSET_CLASS_WEIGHT,
                        assetClass,
                        composition.assetClassWeight(assetClass)));
        composition.holdings().stream()
                .map(Composition.Holding::exposureCurrency)
                .filter(currency -> !currency.equals(composition.referenceCurrency()))
                .distinct()
                .forEach(currency -> check(
                        breaches,
                        rules,
                        RiskLimitKind.MAX_CURRENCY_WEIGHT,
                        currency,
                        composition.currencyWeight(currency)));
        varRatio.ifPresent(ratio -> DefaultRiskLimits.levelsFor(rules, RiskLimitKind.MAX_DAILY_VAR, "")
                .exceededBy(ratio)
                .ifPresent(rule -> breaches.add(new LimitBreach(rule, Optional.empty(), ratio))));
        return new LimitEvaluation(breaches, varRatio.isPresent());
    }

    private static void check(
            List<LimitBreach> breaches, List<LimitRule> rules, RiskLimitKind kind, String subject, BigDecimal share) {
        DefaultRiskLimits.levelsFor(rules, kind, subject)
                .exceededBy(share)
                .ifPresent(rule -> breaches.add(new LimitBreach(rule, Optional.of(subject), share)));
    }

    /** Les limites dépassées, et si la VaR faisait partie du contrôle. */
    public record LimitEvaluation(List<LimitBreach> breaches, boolean isVarMeasured) {

        public LimitEvaluation {
            breaches = List.copyOf(breaches);
        }
    }
}
