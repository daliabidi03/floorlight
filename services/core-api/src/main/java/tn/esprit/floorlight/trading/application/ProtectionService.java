package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.TradingAccount;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionLevels;
import tn.esprit.floorlight.trading.domain.Protections;

/**
 * Protections des positions de l'utilisateur connecté (RSK-03) : stop-loss, take-profit et stop
 * suiveur, posés sur une position ouverte, modifiés ou retirés. Les déclenchements sont l'affaire
 * de {@link ProtectionTrigger}.
 */
@Service
public class ProtectionService {

    static final String PROTECTION_TARGET = "PROTECTION";

    private final Protections protections;
    private final PortfolioLedger ledger;
    private final LatestPrices latestPrices;
    private final PendingOrders pending;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;

    ProtectionService(
            Protections protections,
            PortfolioLedger ledger,
            LatestPrices latestPrices,
            PendingOrders pending,
            ApplicationEventPublisher events,
            TransactionTemplate transaction,
            Clock clock) {
        this.protections = protections;
        this.ledger = ledger;
        this.latestPrices = latestPrices;
        this.pending = pending;
        this.events = events;
        this.transaction = transaction;
        this.clock = clock;
    }

    /** Pose ou change la protection d'une position ouverte. */
    public Protection protect(OrderOwner owner, UUID portfolioId, String symbol, ProtectionLevels levels) {
        TradingAccount account = ledger.account(portfolioId, owner.id())
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        if (account.heldQuantity(symbol).signum() <= 0) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "NO_OPEN_POSITION",
                    "Aucune position ouverte sur " + symbol
                            + " : une protection s'attache à une position, ou à un ordre d'achat.");
        }
        LatestPrice latest = latestPrices
                .latest(symbol)
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "PRICE_UNAVAILABLE",
                        "Aucun prix n'a encore été reçu pour " + symbol + " : réessayez dans un instant."));
        BigDecimal price = latest.price();
        levels.check(price).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        Protection saved = transaction.execute(status -> {
            Instant now = clock.instant();
            Protection protection = protections
                    .findLive(portfolioId, symbol)
                    .map(existing -> {
                        requireSameMode(existing, latest);
                        existing.change(levels, price, now);
                        return existing;
                    })
                    .orElseGet(() -> {
                        Protection created = Protection.onPosition(
                                UUID.randomUUID(), portfolioId, owner.id(), symbol, levels, price, now);
                        created.recordPriceMode(latest.mode());
                        return created;
                    });
            Protection stored = protections.save(protection);
            audit(owner, stored, AuditAction.PROTECTION_SET, details(levels, symbol));
            return stored;
        });
        pending.watchSymbol(symbol);
        return saved;
    }

    /**
     * Une protection garde le mode de sa pose (ADR-107 D2) : la changer pendant un rejeu ou une
     * simulation la rattacherait en silence à ces prix-là. Elle se change au retour de son mode.
     */
    private static void requireSameMode(Protection existing, LatestPrice latest) {
        if (existing.requiredPriceMode() != latest.mode()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    WaitingReasons.MARKET_MODE_CHANGED,
                    "Protection posée en " + existing.requiredPriceMode().label() + " : le moteur est en "
                            + latest.mode().label() + ", elle se change au retour du mode "
                            + existing.requiredPriceMode().label() + ".");
        }
    }

    /** Retire une protection vivante ; la position reste ouverte. */
    public Protection remove(OrderOwner owner, UUID protectionId) {
        return transaction.execute(status -> {
            Protection protection = protections
                    .findById(protectionId)
                    .filter(found -> found.ownerId().equals(owner.id()))
                    .filter(found -> found.status().isLive())
                    .orElseThrow(() -> new BusinessException(
                            Kind.NOT_FOUND,
                            "PROTECTION_NOT_FOUND",
                            "Aucune protection active ne porte l'identifiant " + protectionId + "."));
            protection.cancel("Retirée par vous.", clock.instant());
            Protection stored = protections.save(protection);
            audit(owner, stored, AuditAction.PROTECTION_REMOVED, Map.of("symbol", stored.symbol()));
            return stored;
        });
    }

    /** Protections en attente ou actives d'un portefeuille, par instrument. */
    public List<Protection> live(OrderOwner owner, UUID portfolioId) {
        ledger.account(portfolioId, owner.id())
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        return protections.findLiveByPortfolio(portfolioId);
    }

    private void audit(OrderOwner owner, Protection protection, AuditAction action, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                owner.id(),
                owner.roles(),
                action,
                PROTECTION_TARGET,
                protection.id().toString(),
                details));
    }

    static Map<String, String> details(ProtectionLevels levels, String symbol) {
        return Map.of(
                "symbol", symbol,
                "stopLoss", String.valueOf(levels.stopLossPrice()),
                "takeProfit", String.valueOf(levels.takeProfitPrice()),
                "trailingPercent", String.valueOf(levels.trailingPercent()));
    }
}
