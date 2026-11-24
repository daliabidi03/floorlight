package tn.esprit.floorlight.risk.application;

import static tn.esprit.floorlight.risk.application.RiskInputs.compositionOf;
import static tn.esprit.floorlight.risk.application.RiskInputs.historicalLoss;
import static tn.esprit.floorlight.risk.application.RiskInputs.queryOf;
import static tn.esprit.floorlight.risk.application.RiskInputs.ratio;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.portfolio.PortfolioReset;
import tn.esprit.floorlight.portfolio.PortfolioRetired;
import tn.esprit.floorlight.risk.MarketRiskWatch;
import tn.esprit.floorlight.risk.domain.AlertCause;
import tn.esprit.floorlight.risk.domain.Composition;
import tn.esprit.floorlight.risk.domain.LimitBreaches;
import tn.esprit.floorlight.risk.domain.LimitRule;
import tn.esprit.floorlight.risk.domain.RiskAlert;
import tn.esprit.floorlight.risk.domain.RiskAlertReconciliation;
import tn.esprit.floorlight.risk.domain.RiskAlertReconciliation.AlertChanges;
import tn.esprit.floorlight.risk.domain.RiskAlerts;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.risk.domain.RiskNotifier;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.SweepRotation;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Alertes de risque (RSK-04, ADR-012 D17) : les limites du portefeuille sont recontrôlées après
 * chaque exécution mesurée, après chaque changement de limites, et régulièrement aux cours du moment
 * (l'évolution du marché peut faire dépasser une limite sans aucun ordre). Tous les contrôles passent
 * par le fil des mesures de risque, un seul : deux contrôles d'un même portefeuille ne se croisent
 * jamais. La veille avance par lots et rend la main entre deux lots : un contrôle demandé par un
 * client (changement de limites, réinitialisation) attend au plus un lot, pas toute la veille. Chaque
 * lot ne demande qu'un calcul à market-engine, pour tous ses portefeuilles.
 */
@Service
public class RiskAlertService implements MarketRiskWatch {

    static final int LISTED_ALERTS = 20;
    private static final Logger LOGGER = LoggerFactory.getLogger(RiskAlertService.class);

    private final PortfolioHoldings portfolios;
    private final RiskLimitService limits;
    private final RiskCalculator calculator;
    private final RiskAlerts alerts;
    private final RiskNotifier notifier;
    private final TaskExecutor executor;
    private final PendingChecks pendingChecks;
    private final TransactionTemplate transactions;
    private final Clock clock;
    private final int sweepBatchSize;
    private final int sweepBudget;
    private final AtomicBoolean isSweepRunning = new AtomicBoolean();
    /** Où reprend la veille tournante au prochain passage (lu et écrit par le seul planificateur). */
    private int sweepStart;

    RiskAlertService(
            PortfolioHoldings portfolios,
            RiskLimitService limits,
            RiskCalculator calculator,
            RiskAlerts alerts,
            RiskNotifier notifier,
            @Qualifier("riskReviewExecutor") TaskExecutor executor,
            PendingChecks pendingChecks,
            PlatformTransactionManager transactionManager,
            Clock clock,
            @Value("${floorlight.risk.alert-sweep-batch-size:10}") int sweepBatchSize,
            @Value("${floorlight.risk.alert-sweep-budget:200}") int sweepBudget) {
        this.portfolios = portfolios;
        this.limits = limits;
        this.calculator = calculator;
        this.alerts = alerts;
        this.notifier = notifier;
        this.executor = executor;
        this.pendingChecks = pendingChecks;
        this.transactions = new TransactionTemplate(transactionManager);
        this.clock = clock;
        this.sweepBatchSize = sweepBatchSize;
        this.sweepBudget = sweepBudget;
    }

    /**
     * Veille du marché : une seule à la fois, quel que soit le temps qu'elle prend ; au plus
     * {@code floorlight.risk.alert-sweep-budget} portefeuilles par passage, les suivants au passage
     * d'après (veille tournante, ADR-012 D17).
     */
    @Scheduled(
            fixedDelayString = "${floorlight.risk.alert-sweep-interval:1m}",
            initialDelayString = "${floorlight.risk.alert-sweep-interval:1m}")
    public void scheduleSweep() {
        if (isSweepRunning.compareAndSet(false, true)) {
            SweepRotation.Window<Map.Entry<UUID, UUID>> window =
                    SweepRotation.next(sweepTargets(), sweepStart, sweepBudget);
            sweepStart = window.nextStart();
            submitSweepBatch(() -> sweepFrom(window.targets(), 0));
        }
    }

    /**
     * Recontrôle tout de suite, aux cours du moment, chaque portefeuille qui a une position ouverte
     * ou une alerte encore ouverte (rejeu des clients de démonstration, ADR-017).
     */
    @Override
    public void sweep() {
        List<Map.Entry<UUID, UUID>> targets = sweepTargets();
        for (int from = 0; from < targets.size(); from += sweepBatchSize) {
            checkMarketMoves(targets.subList(from, Math.min(from + sweepBatchSize, targets.size())));
        }
    }

    /** Un lot de la veille, puis le lot suivant remis en fin de file, derrière les contrôles demandés. */
    private void sweepFrom(List<Map.Entry<UUID, UUID>> targets, int from) {
        boolean isLastBatch = true;
        try {
            int until = Math.min(from + sweepBatchSize, targets.size());
            checkMarketMoves(targets.subList(from, until));
            if (until < targets.size()) {
                isLastBatch = false;
                submitSweepBatch(() -> sweepFrom(targets, until));
            }
        } finally {
            if (isLastBatch) {
                isSweepRunning.set(false);
            }
        }
    }

    private void submitSweepBatch(Runnable batch) {
        try {
            executor.execute(batch);
        } catch (TaskRejectedException queueFull) {
            isSweepRunning.set(false);
            LOGGER.atWarn()
                    .log("File des mesures de risque pleine : la veille du marché reprendra au prochain passage");
        }
    }

    /**
     * Chaque portefeuille qui a une position ouverte ou une alerte encore ouverte (une réinitialisation
     * doit pouvoir la refermer), avec son propriétaire.
     */
    private List<Map.Entry<UUID, UUID>> sweepTargets() {
        // Rangés par identifiant : la veille tournante reprend toujours au bon endroit
        Map<UUID, UUID> owners = new TreeMap<>();
        portfolios.withOpenPositions().forEach(owned -> owners.put(owned.portfolioId(), owned.ownerId()));
        alerts.findAllOpen().forEach(alert -> owners.putIfAbsent(alert.portfolioId(), alert.ownerId()));
        return List.copyOf(owners.entrySet());
    }

    /**
     * Un lot de la veille aux cours du moment : la VaR de tous ses portefeuilles en un seul appel à
     * market-engine, qui lit leurs historiques ensemble (moins de charge, même résultat). Un portefeuille
     * dont un contrôle est déjà en file (exécution, changement de limites) est laissé à ce contrôle,
     * qui ouvrira l'alerte avec sa vraie cause.
     */
    private void checkMarketMoves(List<Map.Entry<UUID, UUID>> batch) {
        List<Watched> watched = batch.stream()
                .filter(owned -> !pendingChecks.isPending(owned.getKey()))
                .flatMap(owned -> portfolios
                        .holdings(owned.getKey(), owned.getValue())
                        .map(holdings -> new Watched(owned.getKey(), owned.getValue(), compositionOf(holdings)))
                        .stream())
                .toList();
        List<Optional<BigDecimal>> varRatios =
                measuredVars(watched.stream().map(Watched::composition).toList());
        for (int index = 0; index < watched.size(); index++) {
            Watched portfolio = watched.get(index);
            if (!pendingChecks.isPending(portfolio.portfolioId())) {
                reconcile(
                        portfolio.portfolioId(),
                        portfolio.ownerId(),
                        portfolio.composition(),
                        varRatios.get(index),
                        limits.effectiveRules(portfolio.portfolioId()),
                        AlertCause.MARKET_MOVE);
            }
        }
    }

    private record Watched(UUID portfolioId, UUID ownerId, Composition composition) {}

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    void markLimitCheckPending(RiskLimitsReplaced replaced) {
        pendingChecks.add(replaced.portfolioId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    void forgetLimitCheck(RiskLimitsReplaced replaced) {
        pendingChecks.remove(replaced.portfolioId());
    }

    @TransactionalEventListener
    void onLimitsReplaced(RiskLimitsReplaced replaced) {
        try {
            executor.execute(() -> {
                try {
                    check(replaced.portfolioId(), replaced.ownerId(), AlertCause.LIMIT_CHANGE);
                } finally {
                    pendingChecks.remove(replaced.portfolioId());
                }
            });
        } catch (TaskRejectedException queueFull) {
            // File pleine : le contrôle n'aura pas lieu, la veille du marché reprend ce portefeuille
            pendingChecks.remove(replaced.portfolioId());
            LOGGER.atWarn()
                    .addKeyValue("portfolioId", replaced.portfolioId())
                    .log("File des mesures de risque pleine : contrôle laissé à la veille du marché");
        }
    }

    /**
     * Un portefeuille d'exemple retiré (ADR-107 D4) n'est plus lu par personne : ses alertes encore
     * ouvertes se referment dans la transaction du retrait, sinon la veille les garderait ouvertes.
     */
    @EventListener
    void onPortfolioRetired(PortfolioRetired retired) {
        for (RiskAlert alert : alerts.findOpen(retired.portfolioId())) {
            alert.resolve(retired.at());
            alerts.save(alert);
        }
    }

    /** Après une réinitialisation : plus aucune position, les alertes se referment sans attendre la veille. */
    @TransactionalEventListener
    void onPortfolioReset(PortfolioReset reset) {
        executor.execute(() -> check(reset.portfolioId(), reset.ownerId(), AlertCause.MARKET_MOVE));
    }

    /** Les limites en vigueur maintenant, celles de la plateforme comprises. */
    List<LimitRule> limitsInForce(UUID portfolioId) {
        return limits.effectiveRules(portfolioId);
    }

    /**
     * Juste après une exécution mesurée (D16) : la composition d'après et sa VaR sont déjà connues.
     * L'ordre est jugé avec les limites en vigueur à son exécution : abaissée entre-temps, une limite
     * relève du contrôle qui suit son changement, pas de l'ordre.
     */
    void afterTrade(
            UUID portfolioId,
            UUID ownerId,
            Composition after,
            Optional<BigDecimal> varRatio,
            List<LimitRule> limitsAtExecution) {
        reconcile(portfolioId, ownerId, after, varRatio, limitsAtExecution, AlertCause.AFTER_TRADE);
    }

    /** Les alertes ouvertes, puis celles refermées depuis la dernière réinitialisation. */
    public List<RiskAlert> alertsOf(UUID ownerId, UUID portfolioId) {
        HoldingsSnapshot holdings = owned(ownerId, portfolioId);
        return alerts.findListed(portfolioId, holdings.resetAt().orElse(Instant.EPOCH), LISTED_ALERTS);
    }

    /** « J'ai compris » : l'alerte reste ouverte tant que la limite est dépassée. */
    public RiskAlert acknowledge(UUID ownerId, UUID portfolioId, UUID alertId) {
        owned(ownerId, portfolioId);
        return transactions.execute(status -> {
            if (alerts.acknowledge(alertId, portfolioId, ownerId, clock.instant()) == 0) {
                throw new BusinessException(
                        Kind.NOT_FOUND,
                        "RISK_ALERT_NOT_FOUND",
                        "Aucune alerte de ce portefeuille ne porte l'identifiant " + alertId + ".");
            }
            return alerts.findById(alertId).orElseThrow();
        });
    }

    private void check(UUID portfolioId, UUID ownerId, AlertCause cause) {
        portfolios.holdings(portfolioId, ownerId).ifPresent(holdings -> {
            Composition composition = compositionOf(holdings);
            reconcile(
                    portfolioId,
                    ownerId,
                    composition,
                    measuredVar(composition),
                    limits.effectiveRules(portfolioId),
                    cause);
        });
    }

    /** VaR historique 95 % à 1 jour en part de la valeur ; nulle sans position ; vide si non mesurée. */
    private Optional<BigDecimal> measuredVar(Composition composition) {
        if (composition.holdings().isEmpty()) {
            return Optional.of(BigDecimal.ZERO);
        }
        try {
            return varRatioOf(calculator.report(queryOf(composition)));
        } catch (RiskCalculatorUnavailable unavailable) {
            return Optional.empty();
        }
    }

    /** Les VaR d'un lot, dans son ordre : nulles sans position, vides si market-engine ne répond pas. */
    private List<Optional<BigDecimal>> measuredVars(List<Composition> compositions) {
        List<RiskQuery> invested = compositions.stream()
                .filter(composition -> !composition.holdings().isEmpty())
                .map(RiskInputs::queryOf)
                .toList();
        Iterator<RiskReport> reports;
        try {
            reports = invested.isEmpty()
                    ? Collections.emptyIterator()
                    : calculator.reportAll(invested).iterator();
        } catch (RiskCalculatorUnavailable unavailable) {
            return compositions.stream()
                    .map(composition -> composition.holdings().isEmpty()
                            ? Optional.of(BigDecimal.ZERO)
                            : Optional.<BigDecimal>empty())
                    .toList();
        }
        return compositions.stream()
                .map(composition ->
                        composition.holdings().isEmpty() ? Optional.of(BigDecimal.ZERO) : varRatioOf(reports.next()))
                .toList();
    }

    private static Optional<BigDecimal> varRatioOf(RiskReport report) {
        return historicalLoss(report).map(loss -> ratio(loss.valueAtRiskRatio()));
    }

    private void reconcile(
            UUID portfolioId,
            UUID ownerId,
            Composition composition,
            Optional<BigDecimal> varRatio,
            List<LimitRule> rules,
            AlertCause cause) {
        LimitBreaches.LimitEvaluation evaluation = LimitBreaches.of(composition, rules, varRatio);
        AlertChanges changes;
        try {
            changes = transactions.execute(status -> {
                AlertChanges found = RiskAlertReconciliation.reconcile(
                        portfolioId, ownerId, alerts.findOpen(portfolioId), evaluation, cause, clock.instant());
                found.opened().forEach(alerts::save);
                found.updated().forEach(alerts::save);
                found.resolved().forEach(alerts::save);
                return found;
            });
        } catch (ObjectOptimisticLockingFailureException acknowledgedMeanwhile) {
            LOGGER.atInfo()
                    .addKeyValue("portfolioId", portfolioId)
                    .log("Alerte lue pendant son contrôle : recontrôlée au prochain passage");
            return;
        }
        if (changes != null && changes.isNoticeable()) {
            notifier.alertsChanged(ownerId, portfolioId, changes.newlySerious());
        }
    }

    private HoldingsSnapshot owned(UUID ownerId, UUID portfolioId) {
        return portfolios
                .holdings(portfolioId, ownerId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
    }
}
