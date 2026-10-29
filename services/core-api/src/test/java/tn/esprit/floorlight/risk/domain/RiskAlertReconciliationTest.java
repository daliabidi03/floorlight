package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.LimitBreaches.LimitEvaluation;
import tn.esprit.floorlight.risk.domain.RiskAlertReconciliation.AlertChanges;

/** Ouverture, suivi et fermeture des alertes d'un portefeuille (RSK-04). */
class RiskAlertReconciliationTest {

    private static final UUID PORTFOLIO = UUID.randomUUID();
    private static final UUID OWNER = UUID.randomUUID();
    private static final Instant OPENING = Instant.parse("2026-10-28T14:00:00Z");
    private static final Instant LATER = Instant.parse("2026-10-28T14:01:00Z");
    private static final LimitRule KO_LIMIT = new LimitRule(
            RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal("0.40"), LimitSeverity.BLOCK);
    private static final LimitRule VAR_LIMIT =
            LimitRule.general(RiskLimitKind.MAX_DAILY_VAR, "0.03", LimitSeverity.WARN);

    private static LimitBreach koAt(String share) {
        return new LimitBreach(KO_LIMIT, Optional.of("KO"), new BigDecimal(share));
    }

    private static AlertChanges check(List<RiskAlert> open, LimitEvaluation evaluation) {
        return RiskAlertReconciliation.reconcile(PORTFOLIO, OWNER, open, evaluation, AlertCause.MARKET_MOVE, LATER);
    }

    @Test
    void aNewBreachOpensAnAlertWithItsCause() {
        AlertChanges changes = check(List.of(), new LimitEvaluation(List.of(koAt("0.45")), false));

        assertThat(changes.opened()).singleElement().satisfies(alert -> {
            assertThat(alert.kind()).isEqualTo(RiskLimitKind.MAX_POSITION_WEIGHT);
            assertThat(alert.subject()).contains("KO");
            assertThat(alert.cause()).isEqualTo(AlertCause.MARKET_MOVE);
            assertThat(alert.observedAtOpening()).isEqualByComparingTo("0.45");
            assertThat(alert.isOpen()).isTrue();
        });
        assertThat(changes.isNoticeable()).isTrue();
    }

    @Test
    void aBreachStillThereUpdatesTheAlertWithoutOpeningAnother() {
        RiskAlert open = RiskAlert.open(PORTFOLIO, OWNER, koAt("0.45"), AlertCause.AFTER_TRADE, OPENING);

        AlertChanges changes = check(List.of(open), new LimitEvaluation(List.of(koAt("0.47")), false));

        assertThat(changes.opened()).isEmpty();
        assertThat(changes.isNoticeable()).isFalse();
        assertThat(open.latestObserved()).isEqualByComparingTo("0.47");
        assertThat(open.observedAtOpening()).isEqualByComparingTo("0.45");
        assertThat(open.cause()).isEqualTo(AlertCause.AFTER_TRADE);
        assertThat(open.checkedAt()).isEqualTo(LATER);
    }

    @Test
    void crossingTheBlockingThresholdEscalatesTheOpenWarning() {
        LimitRule warning = new LimitRule(
                RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal("0.40"), LimitSeverity.WARN);
        LimitRule blocking = new LimitRule(
                RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal("0.60"), LimitSeverity.BLOCK);
        RiskAlert open = RiskAlert.open(
                PORTFOLIO,
                OWNER,
                new LimitBreach(warning, Optional.of("KO"), new BigDecimal("0.45")),
                AlertCause.MARKET_MOVE,
                OPENING);

        AlertChanges changes = check(
                List.of(open),
                new LimitEvaluation(
                        List.of(new LimitBreach(blocking, Optional.of("KO"), new BigDecimal("0.65"))), false));

        assertThat(changes.opened()).isEmpty();
        assertThat(changes.escalated()).containsExactly(open);
        assertThat(changes.isNoticeable()).isTrue();
        assertThat(changes.newlySerious()).isEqualTo(1);
        assertThat(open.severity()).isEqualTo(LimitSeverity.BLOCK);
        assertThat(open.threshold()).isEqualByComparingTo("0.60");
    }

    @Test
    void aMeasureBackUnderTheThresholdClosesTheAlert() {
        RiskAlert open = RiskAlert.open(PORTFOLIO, OWNER, koAt("0.45"), AlertCause.MARKET_MOVE, OPENING);

        AlertChanges changes = check(List.of(open), new LimitEvaluation(List.of(), false));

        assertThat(changes.resolved()).containsExactly(open);
        assertThat(open.isOpen()).isFalse();
        assertThat(open.resolvedAt()).contains(LATER);
    }

    @Test
    void aVarAlertStaysOpenWhileTheVarCannotBeMeasured() {
        RiskAlert var = RiskAlert.open(
                PORTFOLIO,
                OWNER,
                new LimitBreach(VAR_LIMIT, Optional.empty(), new BigDecimal("0.035")),
                AlertCause.MARKET_MOVE,
                OPENING);

        assertThat(check(List.of(var), new LimitEvaluation(List.of(), false)).resolved())
                .isEmpty();
        assertThat(var.isOpen()).isTrue();
        assertThat(check(List.of(var), new LimitEvaluation(List.of(), true)).resolved())
                .containsExactly(var);
    }
}
