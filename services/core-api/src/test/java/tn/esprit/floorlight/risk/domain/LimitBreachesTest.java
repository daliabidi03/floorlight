package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.Composition.Holding;
import tn.esprit.floorlight.risk.domain.LimitBreaches.LimitEvaluation;

/**
 * Limites dépassées par une composition (RSK-04), sur 10 000 USD : 4 500 de Coca-Cola, 4 000
 * d'Airbus (en euros), 1 500 de liquidités.
 */
class LimitBreachesTest {

    private static final Composition PORTFOLIO = new Composition(
            "USD",
            new BigDecimal("1500"),
            List.of(
                    new Holding("KO", "EQUITY", "USD", new BigDecimal("45"), new BigDecimal("4500")),
                    new Holding("AIR", "EQUITY", "EUR", new BigDecimal("20"), new BigDecimal("4000"))));
    private static final List<LimitRule> DEFAULTS = DefaultRiskLimits.completedWith(List.of());

    @Test
    void eachHoldingClassAndForeignCurrencyIsCheckedAgainstItsRule() {
        LimitEvaluation evaluation = LimitBreaches.of(PORTFOLIO, DEFAULTS, Optional.empty());

        // KO 45 % > 40 % (avertissement) ; AIR 40 % = 40 % : pas au-delà ; actions 85 % > 80 % ; EUR 40 % < 60 %
        assertThat(evaluation.breaches())
                .extracting(breach -> breach.rule().kind(), LimitBreach::subject, LimitBreach::observed)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(
                                RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal("0.450000")),
                        org.assertj.core.groups.Tuple.tuple(
                                RiskLimitKind.MAX_ASSET_CLASS_WEIGHT,
                                Optional.of("EQUITY"),
                                new BigDecimal("0.850000")));
        assertThat(evaluation.isVarMeasured()).isFalse();
    }

    @Test
    void aShareBeyondTheBlockingThresholdIsABlockingBreach() {
        // KO 65 % : au-delà de l'avertissement (40 %) et du blocage (60 %) : la limite dépassée est le blocage
        Composition heavy = new Composition(
                "USD",
                new BigDecimal("3500"),
                List.of(new Holding("KO", "EQUITY", "USD", new BigDecimal("65"), new BigDecimal("6500"))));

        LimitEvaluation evaluation = LimitBreaches.of(heavy, DEFAULTS, Optional.empty());

        assertThat(evaluation.breaches())
                .filteredOn(breach -> breach.rule().kind() == RiskLimitKind.MAX_POSITION_WEIGHT)
                .singleElement()
                .satisfies(breach -> {
                    assertThat(breach.rule().severity()).isEqualTo(LimitSeverity.BLOCK);
                    assertThat(breach.rule().threshold()).isEqualByComparingTo("0.60");
                });
        assertThat(LimitBreaches.of(PORTFOLIO, DEFAULTS, Optional.empty())
                        .breaches()
                        .getFirst()
                        .rule()
                        .severity())
                .isEqualTo(LimitSeverity.WARN);
    }

    @Test
    void aRuleForOneTargetReplacesTheGeneralRule() {
        List<LimitRule> rules = DefaultRiskLimits.completedWith(List.of(
                new LimitRule(
                        RiskLimitKind.MAX_POSITION_WEIGHT,
                        Optional.of("KO"),
                        new BigDecimal("0.50"),
                        LimitSeverity.WARN),
                new LimitRule(
                        RiskLimitKind.MAX_CURRENCY_WEIGHT,
                        Optional.of("EUR"),
                        new BigDecimal("0.30"),
                        LimitSeverity.WARN)));

        LimitEvaluation evaluation = LimitBreaches.of(PORTFOLIO, rules, Optional.empty());

        assertThat(evaluation.breaches())
                .extracting(breach -> breach.rule().kind())
                .containsExactly(RiskLimitKind.MAX_ASSET_CLASS_WEIGHT, RiskLimitKind.MAX_CURRENCY_WEIGHT);
    }

    @Test
    void theVarCountsOnlyWhenItWasMeasured() {
        // VaR 3,5 % de la valeur, limite de la plateforme 3 %
        LimitEvaluation evaluation = LimitBreaches.of(PORTFOLIO, DEFAULTS, Optional.of(new BigDecimal("0.035")));

        assertThat(evaluation.isVarMeasured()).isTrue();
        assertThat(evaluation.breaches())
                .filteredOn(breach -> breach.rule().kind() == RiskLimitKind.MAX_DAILY_VAR)
                .singleElement()
                .satisfies(breach -> assertThat(breach.subject()).isEmpty());
    }

    @Test
    void cashOnlyBreachesNothing() {
        Composition cash = new Composition("USD", new BigDecimal("10000"), List.of());

        assertThat(LimitBreaches.of(cash, DEFAULTS, Optional.of(BigDecimal.ZERO))
                        .breaches())
                .isEmpty();
    }
}
