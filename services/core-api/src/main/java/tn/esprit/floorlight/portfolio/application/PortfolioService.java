package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.ExecutionProvenance;
import tn.esprit.floorlight.portfolio.ExecutionProvenance.PriceModes;
import tn.esprit.floorlight.portfolio.PortfolioReset;
import tn.esprit.floorlight.portfolio.PortfolioRetired;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioKind;
import tn.esprit.floorlight.portfolio.domain.PortfolioRules;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.Positions;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Portefeuilles de l'utilisateur connecté (TRD-04, OBJ-04) : ouverture, liste, renommage,
 * réinitialisation. Un utilisateur ne voit que les siens : celui d'un autre est « introuvable ».
 */
@Service
public class PortfolioService {

    static final String PORTFOLIO_TARGET = "PORTFOLIO";

    private final Portfolios portfolios;
    private final PortfolioTransactions transactions;
    private final Positions positions;
    private final PortfolioValuation valuation;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final ExecutionProvenance provenance;

    PortfolioService(
            Portfolios portfolios,
            PortfolioTransactions transactions,
            Positions positions,
            PortfolioValuation valuation,
            ApplicationEventPublisher events,
            Clock clock,
            ExecutionProvenance provenance) {
        this.portfolios = portfolios;
        this.transactions = transactions;
        this.positions = positions;
        this.valuation = valuation;
        this.events = events;
        this.clock = clock;
        this.provenance = provenance;
    }

    /**
     * Les modes des prix des exécutions de ces portefeuilles (ADR-107 D3), déjà lus par l'appelant pour
     * leur titulaire : une seule lecture pour toute la liste.
     */
    @Transactional(readOnly = true)
    public Map<UUID, PriceModes> provenanceOf(List<PortfolioSummary> summaries) {
        return provenance.of(summaries.stream().map(PortfolioSummary::id).toList());
    }

    @Transactional
    public PortfolioSummary open(
            PortfolioOwner owner, String name, ReferenceCurrency currency, BigDecimal initialCapital) {
        if (portfolios.countPersonalByOwner(owner.id()) >= PortfolioRules.MAX_PORTFOLIOS_PER_USER) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "PORTFOLIO_LIMIT_REACHED",
                    "Vous avez déjà " + PortfolioRules.MAX_PORTFOLIOS_PER_USER
                            + " portefeuilles : réinitialisez-en un plutôt que d'en ouvrir un autre.");
        }
        requireFreeName(owner, name);
        Instant now = clock.instant();
        Portfolio portfolio =
                portfolios.save(Portfolio.open(UUID.randomUUID(), owner.id(), name, currency, initialCapital, now));
        transactions.append(PortfolioTransaction.initialCapital(UUID.randomUUID(), portfolio, now));
        audit(
                owner,
                AuditAction.PORTFOLIO_OPENED,
                portfolio,
                Map.of(
                        "currency",
                        currency.name(),
                        "initialCapital",
                        portfolio.initialCapital().toPlainString()));
        return valuation.summarize(portfolio);
    }

    /** Le portefeuille d'exemple d'un compte, et s'il vient d'être ouvert. */
    public record ExamplePortfolio(PortfolioSummary summary, boolean isNew) {}

    /**
     * Portefeuille d'exemple de {@code task seed} (EXT-28, ADR-045) : ouvert une fois par compte ;
     * relancer rend celui qui existe. Inscrit au journal sans acteur, avec son origine : ce n'est
     * pas l'utilisateur qui l'a ouvert.
     */
    @Transactional
    public ExamplePortfolio openExample(UUID ownerId) {
        Optional<Portfolio> existing = portfolios.findExampleByOwner(ownerId);
        if (existing.isPresent()) {
            return new ExamplePortfolio(valuation.summarize(existing.get()), false);
        }
        Instant now = clock.instant();
        Portfolio portfolio = portfolios.save(Portfolio.openExample(UUID.randomUUID(), ownerId, now));
        transactions.append(PortfolioTransaction.initialCapital(UUID.randomUUID(), portfolio, now));
        events.publishEvent(new AuditableAction(
                null,
                Set.of(),
                AuditAction.PORTFOLIO_OPENED,
                PORTFOLIO_TARGET,
                portfolio.id().toString(),
                Map.of("origin", "task seed", "kind", PortfolioKind.EXAMPLE.name(), "ownerId", ownerId.toString())));
        return new ExamplePortfolio(valuation.summarize(portfolio), true);
    }

    /**
     * Retire un portefeuille d'exemple (ADR-107 D4) : gardé en base avec sa raison, invisible ensuite ;
     * ses ordres actifs, protections et stratégies en direct s'arrêtent dans la même transaction
     * (événement {@link PortfolioRetired}). Un nouvel exemple s'ouvre ensuite par {@link #openExample}.
     * Inscrit au journal sans acteur, comme l'ouverture : ce n'est pas le titulaire qui l'a fait.
     */
    @Transactional
    public void retireExample(UUID portfolioId, String reason) {
        Portfolio portfolio = portfolios
                .lockById(portfolioId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun portefeuille visible ne porte l'identifiant " + portfolioId + "."));
        Instant now = clock.instant();
        portfolio.retire(reason, now);
        portfolios.save(portfolio);
        events.publishEvent(new PortfolioRetired(portfolio.id(), portfolio.ownerId(), now));
        events.publishEvent(new AuditableAction(
                null,
                Set.of(),
                AuditAction.PORTFOLIO_RETIRED,
                PORTFOLIO_TARGET,
                portfolio.id().toString(),
                Map.of("ownerId", portfolio.ownerId().toString(), "reason", reason.strip())));
    }

    @Transactional(readOnly = true)
    public List<PortfolioSummary> list(PortfolioOwner owner) {
        return portfolios.findByOwner(owner.id()).stream()
                .map(valuation::summarize)
                .toList();
    }

    @Transactional(readOnly = true)
    public PortfolioSummary get(PortfolioOwner owner, UUID portfolioId) {
        return valuation.summarize(owned(owner, portfolioId));
    }

    @Transactional
    public PortfolioSummary rename(PortfolioOwner owner, UUID portfolioId, String name) {
        Portfolio portfolio = owned(owner, portfolioId);
        if (!portfolio.name().equalsIgnoreCase(name.strip())) {
            requireFreeName(owner, name);
        }
        portfolio.rename(name);
        return valuation.summarize(portfolio);
    }

    /**
     * Liquidités remises au capital initial, positions retirées sans être vendues, ordres actifs
     * annulés par le trading (événement {@link PortfolioReset}, même transaction) ; le journal garde
     * tout et note la réinitialisation (ADR-012 D7).
     */
    @Transactional
    public PortfolioSummary reset(PortfolioOwner owner, UUID portfolioId) {
        Portfolio portfolio = portfolios
                .lockById(portfolioId)
                .filter(found -> found.isOwnedBy(owner.id()))
                .orElseThrow(() -> notFound(portfolioId));
        BigDecimal cashBefore = portfolio.cash();
        Instant now = clock.instant();
        portfolio.reset(now);
        List<Position> removed = positions.findOpenByPortfolio(portfolio.id());
        removed.forEach(position -> position.closeForReset(now));
        transactions.append(PortfolioTransaction.reset(UUID.randomUUID(), portfolio, cashBefore, now));
        events.publishEvent(new PortfolioReset(portfolio.id(), owner.id(), now));
        audit(
                owner,
                AuditAction.PORTFOLIO_RESET,
                portfolio,
                Map.of("cashBefore", cashBefore.toPlainString(), "positionsRemoved", String.valueOf(removed.size())));
        return valuation.summarize(portfolio);
    }

    /** Positions ouvertes, valorisées au dernier cours et au taux du moment (UI-04, F-TRD-02). */
    @Transactional(readOnly = true)
    public List<PositionView> openPositions(PortfolioOwner owner, UUID portfolioId) {
        return valuation.valueOpenPositions(owned(owner, portfolioId));
    }

    /** Positions fermées, de la plus récente à la plus ancienne (UI-04). */
    @Transactional(readOnly = true)
    public List<PositionView> closedPositions(PortfolioOwner owner, UUID portfolioId) {
        return positions.findByPortfolio(owned(owner, portfolioId).id()).stream()
                .filter(Position::isClosed)
                .sorted(Comparator.comparing(
                                (Position position) -> position.closedAt().orElseThrow())
                        .reversed())
                .map(PositionView::closed)
                .toList();
    }

    /** Répartition par classe d'actifs et par devise (UI-03, F-TRD-10). */
    @Transactional(readOnly = true)
    public Allocation allocation(PortfolioOwner owner, UUID portfolioId) {
        return valuation.allocate(owned(owner, portfolioId));
    }

    @Transactional(readOnly = true)
    public List<PortfolioTransaction> transactions(PortfolioOwner owner, UUID portfolioId) {
        return transactions.findByPortfolio(owned(owner, portfolioId).id());
    }

    private Portfolio owned(PortfolioOwner owner, UUID portfolioId) {
        return portfolios
                .findById(portfolioId)
                .filter(portfolio -> portfolio.isOwnedBy(owner.id()))
                .orElseThrow(() -> notFound(portfolioId));
    }

    private void requireFreeName(PortfolioOwner owner, String name) {
        if (name != null && portfolios.existsByOwnerAndName(owner.id(), name.strip())) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "PORTFOLIO_NAME_TAKEN", "Vous avez déjà un portefeuille de ce nom.");
        }
    }

    private void audit(PortfolioOwner owner, AuditAction action, Portfolio portfolio, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                owner.id(),
                owner.roles(),
                action,
                PORTFOLIO_TARGET,
                portfolio.id().toString(),
                details));
    }

    private static BusinessException notFound(UUID portfolioId) {
        return new BusinessException(
                Kind.NOT_FOUND,
                "PORTFOLIO_NOT_FOUND",
                "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
    }
}
