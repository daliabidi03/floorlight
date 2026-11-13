package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.portfolio.ExecutedTrade;
import tn.esprit.floorlight.portfolio.LedgerOutcome;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.TradeRecorded;
import tn.esprit.floorlight.portfolio.TradeSide;
import tn.esprit.floorlight.portfolio.TradingAccount;
import tn.esprit.floorlight.portfolio.TradingWindow;
import tn.esprit.floorlight.portfolio.domain.ConversionTrace;
import tn.esprit.floorlight.portfolio.domain.ExecutionLine;
import tn.esprit.floorlight.portfolio.domain.MoneyText;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioKind;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.PositionChange;
import tn.esprit.floorlight.portfolio.domain.Positions;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;
import tn.esprit.floorlight.portfolio.domain.Trade;
import tn.esprit.floorlight.portfolio.domain.TransactionKind;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Grand livre des portefeuilles (ADR-002 D6) : chaque exécution débite ou crédite les liquidités,
 * met la position à jour et s'inscrit au journal, conversion de devises comprise (TRD-04).
 */
@Component
class PortfolioLedgerService implements PortfolioLedger {

    /** Décimales de la valeur d'une unité exécutée, dans la devise du portefeuille. */
    private static final int UNIT_VALUE_SCALE = 10;

    private final Portfolios portfolios;
    private final Positions positions;
    private final PortfolioTransactions transactions;
    private final ApplicationEventPublisher events;

    PortfolioLedgerService(
            Portfolios portfolios,
            Positions positions,
            PortfolioTransactions transactions,
            ApplicationEventPublisher events) {
        this.portfolios = portfolios;
        this.positions = positions;
        this.transactions = transactions;
        this.events = events;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<TradingAccount> account(UUID portfolioId, UUID ownerId) {
        return portfolios
                .findById(portfolioId)
                .filter(found -> found.isOwnedBy(ownerId))
                .map(this::accountOf);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<TradingAccount> lockForTrading(UUID portfolioId, UUID ownerId) {
        return portfolios
                .lockById(portfolioId)
                .filter(found -> found.isOwnedBy(ownerId))
                .map(this::accountOf);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public LedgerOutcome record(ExecutedTrade trade) {
        Portfolio portfolio = portfolios
                .findById(trade.portfolioId())
                .orElseThrow(() -> new IllegalStateException("portefeuille absent : " + trade.portfolioId()));
        ReferenceCurrency currency = portfolio.referenceCurrency();
        ConversionTrace conversion = traceOf(trade.rate());
        BigDecimal settlement = conversion.convert(trade.notional(), currency);
        BigDecimal fee = conversion.convert(trade.commission(), currency);
        if (!portfolio.isTradingOpenAt(trade.executedAt())) {
            // Ordre en attente déclenché hors du concours (ADR-026 D1) : rien ne change
            return new LedgerOutcome.Refused(
                    "TRADING_WINDOW_CLOSED",
                    new TradingWindow(
                                    portfolio.tradingOpensAt().orElseThrow(),
                                    portfolio.tradingClosesAt().orElseThrow())
                            .closedReason(trade.executedAt()));
        }
        Optional<Position> open = positions.findOpen(portfolio.id(), trade.symbol());
        Optional<LedgerOutcome.Refused> refusal = refusalOf(trade, portfolio, open, settlement.add(fee));
        if (refusal.isPresent()) {
            return refusal.get();
        }
        BigDecimal cashBefore = portfolio.cash();
        // Lue avant l'exécution : la position ouverte est modifiée sur place
        BigDecimal quantityBefore = open.map(Position::quantity).orElse(BigDecimal.ZERO);
        BigDecimal signedQuantity = trade.side() == TradeSide.BUY
                ? trade.quantity()
                : trade.quantity().negate();
        Trade domainTrade = new Trade(signedQuantity, trade.price(), settlement, fee, trade.executedAt());
        // La position d'abord : le résultat réalisé d'une vente est gardé avec son mouvement (V83)
        BigDecimal realized = updatePosition(portfolio, trade, open, domainTrade);
        moveCash(portfolio, trade, conversion, settlement, fee, realized);
        events.publishEvent(new TradeRecorded(
                portfolio.id(),
                portfolio.ownerId(),
                trade.executionId(),
                trade.symbol(),
                trade.side(),
                trade.quantity(),
                settlement.divide(trade.quantity(), UNIT_VALUE_SCALE, RoundingMode.HALF_EVEN),
                cashBefore,
                portfolio.cash(),
                quantityBefore,
                quantityBefore.add(signedQuantity),
                trade.executedAt()));
        return new LedgerOutcome.Recorded(settlement, fee, portfolio.cash(), realized);
    }

    /** Vente à découvert fermée en Phase 4 (ADR-012 D1) ; jamais de liquidités négatives. */
    private static Optional<LedgerOutcome.Refused> refusalOf(
            ExecutedTrade trade, Portfolio portfolio, Optional<Position> open, BigDecimal buyCost) {
        if (trade.side() == TradeSide.SELL) {
            BigDecimal held = open.map(Position::quantity).orElse(BigDecimal.ZERO);
            if (held.compareTo(trade.quantity()) < 0) {
                return Optional.of(new LedgerOutcome.Refused(
                        "SHORT_SELLING_NOT_OPEN",
                        "La vente à découvert n'est pas ouverte dans cette version : vous détenez "
                                + NumberText.compact(held) + " " + trade.symbol() + ", l'ordre en vend "
                                + NumberText.compact(trade.quantity()) + "."));
            }
            return Optional.empty();
        }
        if (portfolio.cash().compareTo(buyCost) < 0) {
            ReferenceCurrency currency = portfolio.referenceCurrency();
            return Optional.of(new LedgerOutcome.Refused(
                    "INSUFFICIENT_CASH",
                    "Liquidités insuffisantes : il faut " + MoneyText.of(buyCost, currency)
                            + " frais compris, le portefeuille en a " + MoneyText.of(portfolio.cash(), currency)
                            + "."));
        }
        return Optional.empty();
    }

    private void moveCash(
            Portfolio portfolio,
            ExecutedTrade trade,
            ConversionTrace conversion,
            BigDecimal settlement,
            BigDecimal fee,
            BigDecimal realized) {
        String quantity = trade.quantity().stripTrailingZeros().toPlainString();
        boolean isBuy = trade.side() == TradeSide.BUY;
        String what = quantity + " " + trade.symbol();
        String movement = (isBuy ? "Achat de " : "Vente de ") + what;
        String feeDescription = "Frais de courtage de " + (isBuy ? "l'achat de " : "la vente de ") + what;
        if (isBuy) {
            portfolio.debit(settlement);
        } else {
            portfolio.credit(settlement);
        }
        transactions.append(PortfolioTransaction.ofExecution(
                UUID.randomUUID(),
                portfolio,
                isBuy ? TransactionKind.BUY : TransactionKind.SELL,
                isBuy ? settlement.negate() : settlement,
                lineOf(trade, trade.notional(), conversion),
                movement,
                isBuy ? null : realized));
        if (fee.signum() > 0) {
            portfolio.debit(fee);
            transactions.append(PortfolioTransaction.ofExecution(
                    UUID.randomUUID(),
                    portfolio,
                    TransactionKind.FEE,
                    fee.negate(),
                    lineOf(trade, trade.commission(), conversion),
                    feeDescription,
                    null));
        }
    }

    private BigDecimal updatePosition(
            Portfolio portfolio, ExecutedTrade trade, Optional<Position> open, Trade domainTrade) {
        if (open.isEmpty()) {
            positions.save(newPosition(portfolio, trade, domainTrade));
            return portfolio.referenceCurrency().round(BigDecimal.ZERO);
        }
        Position position = open.get();
        PositionChange change = position.apply(domainTrade);
        if (change.remainder().isPresent()) {
            positions.saveAndFlush(position);
            positions.save(newPosition(portfolio, trade, change.remainder().get()));
        }
        return change.realizedPnl();
    }

    private static Position newPosition(Portfolio portfolio, ExecutedTrade trade, Trade opening) {
        return Position.open(
                UUID.randomUUID(),
                portfolio.id(),
                trade.symbol(),
                trade.assetClass(),
                trade.priceCurrency(),
                portfolio.referenceCurrency(),
                opening);
    }

    private static ExecutionLine lineOf(ExecutedTrade trade, BigDecimal instrumentAmount, ConversionTrace conversion) {
        return new ExecutionLine(
                trade.executionId(),
                trade.symbol(),
                trade.quantity(),
                trade.price(),
                trade.priceCurrency(),
                instrumentAmount,
                conversion,
                trade.executedAt());
    }

    private static ConversionTrace traceOf(ExchangeRate rate) {
        return new ConversionTrace(rate.rate(), String.join(" ", rate.pairs()), rate.source(), rate.quotedAt());
    }

    private TradingAccount accountOf(Portfolio portfolio) {
        Map<String, BigDecimal> held = positions.findOpenByPortfolio(portfolio.id()).stream()
                .collect(Collectors.toMap(Position::symbol, Position::quantity));
        TradingWindow window = portfolio.kind() == PortfolioKind.COMPETITION
                ? new TradingWindow(
                        portfolio.tradingOpensAt().orElseThrow(),
                        portfolio.tradingClosesAt().orElseThrow())
                : null;
        return new TradingAccount(portfolio.id(), portfolio.referenceCurrency().name(), portfolio.cash(), held, window);
    }
}
