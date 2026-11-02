package tn.esprit.floorlight.risk.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.transaction.PlatformTransactionManager;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot.Holding;
import tn.esprit.floorlight.portfolio.OwnedPortfolio;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.risk.domain.DefaultRiskLimits;
import tn.esprit.floorlight.risk.domain.RiskAlerts;
import tn.esprit.floorlight.risk.domain.RiskNotifier;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;

/**
 * Veille du marché par lots (ADR-012 D17) : cinq portefeuilles investis, lots de deux. market-engine
 * est appelé une fois par lot, jamais portefeuille par portefeuille ; un lot sans portefeuille investi
 * ne l'appelle pas.
 */
class RiskAlertSweepTest {

    private static final int BATCH_SIZE = 2;
    /** Assez pour tous les portefeuilles des tests, sauf celui de la veille tournante. */
    private static final int SWEEP_BUDGET = 100;

    private final PortfolioHoldings portfolios = mock(PortfolioHoldings.class);
    private final RiskLimitService limits = mock(RiskLimitService.class);
    private final RiskAlerts alerts = mock(RiskAlerts.class);
    private final ScriptedRiskCalculator calculator = new ScriptedRiskCalculator();
    private final PendingChecks pendingChecks = new PendingChecks();
    private RiskAlertService service;

    @BeforeEach
    void createTheService() {
        when(limits.effectiveRules(any())).thenReturn(DefaultRiskLimits.RULES);
        when(alerts.findOpen(any())).thenReturn(List.of());
        when(alerts.findAllOpen()).thenReturn(List.of());
        service = new RiskAlertService(
                portfolios,
                limits,
                calculator,
                alerts,
                mock(RiskNotifier.class),
                new SyncTaskExecutor(),
                pendingChecks,
                mock(PlatformTransactionManager.class),
                Clock.systemUTC(),
                BATCH_SIZE,
                SWEEP_BUDGET);
    }

    private List<OwnedPortfolio> watched(int count, boolean isInvested) {
        return IntStream.range(0, count)
                .mapToObj(index -> {
                    OwnedPortfolio owned = new OwnedPortfolio(UUID.randomUUID(), UUID.randomUUID());
                    List<Holding> holdings = isInvested
                            ? List.of(new Holding("KO", "EQUITY", "USD", BigDecimal.TEN, new BigDecimal("700.00")))
                            : List.of();
                    when(portfolios.holdings(owned.portfolioId(), owned.ownerId()))
                            .thenReturn(Optional.of(new HoldingsSnapshot(
                                    owned.portfolioId(),
                                    "USD",
                                    new BigDecimal("9300.00"),
                                    holdings,
                                    true,
                                    Optional.empty())));
                    return owned;
                })
                .toList();
    }

    @Test
    void fivePortfoliosInBatchesOfTwoMakeThreeCallsAndNoneOneByOne() {
        List<OwnedPortfolio> invested = watched(5, true);
        when(portfolios.withOpenPositions()).thenReturn(invested);

        service.sweep();

        assertThat(calculator.batchSizes()).containsExactly(2, 2, 1);
        assertThat(calculator.singleCalls()).isZero();
    }

    @Test
    void theScheduledSweepMakesTheSameCallsBatchAfterBatch() {
        List<OwnedPortfolio> invested = watched(5, true);
        when(portfolios.withOpenPositions()).thenReturn(invested);

        service.scheduleSweep();

        assertThat(calculator.batchSizes()).containsExactly(2, 2, 1);
        assertThat(calculator.singleCalls()).isZero();
    }

    @Test
    void overItsBudgetTheScheduledSweepTurnsThroughThePortfoliosPassAfterPass() {
        RiskAlertService bounded = new RiskAlertService(
                portfolios,
                limits,
                calculator,
                alerts,
                mock(RiskNotifier.class),
                new SyncTaskExecutor(),
                pendingChecks,
                mock(PlatformTransactionManager.class),
                Clock.systemUTC(),
                BATCH_SIZE,
                3);
        List<OwnedPortfolio> invested = watched(5, true);
        when(portfolios.withOpenPositions()).thenReturn(invested);

        // Budget 3 sur 5 portefeuilles : 3 (lots de 2 et 1), puis les 2 suivants et le premier
        bounded.scheduleSweep();
        bounded.scheduleSweep();

        assertThat(calculator.batchSizes()).containsExactly(2, 1, 2, 1);
        assertThat(calculator.singleCalls()).isZero();
    }

    @Test
    void aBatchWithoutAnyInvestedPortfolioDoesNotCallMarketEngine() {
        List<OwnedPortfolio> cashOnly = watched(2, false);
        when(portfolios.withOpenPositions()).thenReturn(cashOnly);

        service.sweep();

        assertThat(calculator.batchSizes()).isEmpty();
        assertThat(calculator.singleCalls()).isZero();
    }

    @Test
    void aPortfolioWaitingForItsOwnCheckIsLeftOutOfTheBatch() {
        List<OwnedPortfolio> invested = watched(2, true);
        when(portfolios.withOpenPositions()).thenReturn(invested);
        pendingChecks.add(invested.get(0).portfolioId());

        service.sweep();

        assertThat(calculator.batchSizes()).containsExactly(1);
    }
}
