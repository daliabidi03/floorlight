package tn.esprit.floorlight.risk.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.risk.PlannedTrade;
import tn.esprit.floorlight.risk.PreTradeRisk;
import tn.esprit.floorlight.risk.domain.Composition;
import tn.esprit.floorlight.risk.domain.LimitRule;
import tn.esprit.floorlight.risk.domain.LimitSeverity;
import tn.esprit.floorlight.risk.domain.PreTradeAssessment;
import tn.esprit.floorlight.risk.domain.PreTradeEvaluation;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;
import tn.esprit.floorlight.risk.domain.TradeIntent;
import tn.esprit.floorlight.risk.domain.VarChange;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Feu de risque d'un ordre envisagé (RSK-01, ADR-012 D14) : la composition du moment, puis la même
 * après l'ordre au prix donné (ou au dernier cours), mesurées face aux limites du portefeuille ; la
 * VaR avant et après vient de market-engine. Rien n'est enregistré.
 */
@Service
public class PreTradeCheckService implements PreTradeRisk {

    private static final int RATIO_SCALE = 6;

    private final PortfolioHoldings portfolios;
    private final InstrumentCatalogue catalogue;
    private final LatestPrices latestPrices;
    private final ExchangeRates exchangeRates;
    private final RiskLimitService limits;
    private final RiskCalculator calculator;

    PreTradeCheckService(
            PortfolioHoldings portfolios,
            InstrumentCatalogue catalogue,
            LatestPrices latestPrices,
            ExchangeRates exchangeRates,
            RiskLimitService limits,
            RiskCalculator calculator) {
        this.portfolios = portfolios;
        this.catalogue = catalogue;
        this.latestPrices = latestPrices;
        this.exchangeRates = exchangeRates;
        this.limits = limits;
        this.calculator = calculator;
    }

    /**
     * Le feu de risque complet, VaR et diversification avant et après comprises (affiché avant de
     * confirmer l'ordre).
     */
    public PreTradeCheck assess(UUID ownerId, UUID portfolioId, PlannedTrade trade) {
        Measured measured = measure(ownerId, portfolioId, trade, true);
        return new PreTradeCheck(
                measured.assessment(),
                measured.comparison().flatMap(comparison -> score(comparison.before())),
                measured.comparison().flatMap(comparison -> score(comparison.after())));
    }

    /**
     * Revérifié au passage de l'ordre. La VaR n'est demandée à market-engine que si une limite de VaR
     * bloque : sans elle, les limites de parts suffisent, calculées sur place.
     */
    @Override
    public Optional<String> blockingReason(UUID ownerId, UUID portfolioId, PlannedTrade trade) {
        boolean isVarBlocking = limits.effectiveRules(portfolioId).stream()
                .anyMatch(rule -> rule.kind() == RiskLimitKind.MAX_DAILY_VAR && rule.severity() == LimitSeverity.BLOCK);
        return measure(ownerId, portfolioId, trade, isVarBlocking).assessment().blockingReason();
    }

    /** Le feu, et ce que market-engine a mesuré avant et après (vide sans appel ou sans réponse). */
    private record Measured(PreTradeAssessment assessment, Optional<RiskComparison> comparison) {}

    private Measured measure(UUID ownerId, UUID portfolioId, PlannedTrade trade, boolean withMarketEngine) {
        HoldingsSnapshot snapshot = portfolios
                .holdings(portfolioId, ownerId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        TradeIntent intent = intentOf(trade, snapshot.referenceCurrency());
        Composition before = compositionOf(snapshot);
        List<LimitRule> rules = limits.effectiveRules(portfolioId);
        Optional<RiskComparison> comparison =
                withMarketEngine ? compare(before, before.after(intent)) : Optional.empty();
        Optional<VarChange> var = comparison.flatMap(PreTradeCheckService::varChange);
        return new Measured(PreTradeEvaluation.evaluate(before, intent, rules, var), comparison);
    }

    private TradeIntent intentOf(PlannedTrade trade, String referenceCurrency) {
        InstrumentTerms terms = catalogue
                .find(trade.symbol())
                .filter(InstrumentTerms::isTradable)
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "INSTRUMENT_NOT_TRADABLE",
                        "Aucun instrument négociable ne porte le symbole " + trade.symbol() + "."));
        BigDecimal price = trade.price()
                .or(() -> latestPrices.latest(trade.symbol()).map(LatestPrice::price))
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "PRICE_UNAVAILABLE",
                        "Aucun prix n'a encore été reçu pour " + trade.symbol() + " : réessayez dans un instant."));
        BigDecimal rate = exchangeRates
                .rate(terms.currency(), referenceCurrency)
                .map(ExchangeRate::rate)
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "EXCHANGE_RATE_UNAVAILABLE",
                        "Aucun taux " + terms.currency() + "/" + referenceCurrency
                                + " n'a encore été reçu : réessayez dans un instant."));
        int decimals = Currency.getInstance(referenceCurrency).getDefaultFractionDigits();
        BigDecimal amount = trade.quantity().multiply(price).multiply(rate).setScale(decimals, RoundingMode.HALF_EVEN);
        return new TradeIntent(
                terms.symbol(),
                terms.assetClass(),
                HoldingsSnapshot.exposureCurrencyOf(terms.symbol(), terms.assetClass(), terms.currency()),
                trade.isBuy(),
                trade.quantity(),
                amount);
    }

    private static Composition compositionOf(HoldingsSnapshot snapshot) {
        return new Composition(
                snapshot.referenceCurrency(),
                snapshot.cash(),
                snapshot.holdings().stream()
                        .map(holding -> new Composition.Holding(
                                holding.symbol(),
                                holding.assetClass(),
                                holding.exposureCurrency(),
                                holding.quantity(),
                                holding.value()))
                        .toList());
    }

    /**
     * Avant et après chez market-engine ; vide si l'achat dépasse les liquidités (il est bloqué) ou
     * si market-engine ne répond pas : le feu le dit sans inventer.
     */
    private Optional<RiskComparison> compare(Composition before, Composition after) {
        if (after.cash().signum() < 0) {
            return Optional.empty();
        }
        try {
            return Optional.of(calculator.compare(queryOf(before), queryOf(after)));
        } catch (RiskCalculatorUnavailable unavailable) {
            return Optional.empty();
        }
    }

    /** VaR historique avant et après ; vide si l'historique est trop court. */
    private static Optional<VarChange> varChange(RiskComparison comparison) {
        Optional<Loss> beforeLoss = historicalLoss(comparison.before());
        Optional<Loss> afterLoss = historicalLoss(comparison.after());
        boolean isBeforeEmpty = comparison.before().status() == RiskStatus.NO_POSITION;
        if (afterLoss.isEmpty() || (beforeLoss.isEmpty() && !isBeforeEmpty)) {
            return Optional.empty();
        }
        return Optional.of(new VarChange(
                beforeLoss.map(loss -> ratio(loss.valueAtRiskRatio())).orElse(BigDecimal.ZERO),
                ratio(afterLoss.get().valueAtRiskRatio()),
                beforeLoss.map(loss -> BigDecimal.valueOf(loss.valueAtRisk())).orElse(BigDecimal.ZERO),
                BigDecimal.valueOf(afterLoss.get().valueAtRisk())));
    }

    private static Optional<Integer> score(RiskReport report) {
        return report.diversification().map(RiskReport.Diversification::score);
    }

    private static Optional<Loss> historicalLoss(RiskReport report) {
        return report.portfolio()
                .flatMap(indicators -> indicators.losses().stream()
                        .filter(loss -> loss.method() == VarMethod.HISTORICAL)
                        .findFirst());
    }

    private static BigDecimal ratio(double value) {
        return BigDecimal.valueOf(value).setScale(RATIO_SCALE, RoundingMode.HALF_EVEN);
    }

    private static RiskQuery queryOf(Composition composition) {
        return new RiskQuery(
                composition.referenceCurrency(),
                composition.cash(),
                composition.holdings().stream()
                        .map(holding -> new RiskHolding(holding.symbol(), holding.quantity(), holding.value()))
                        .toList());
    }
}
