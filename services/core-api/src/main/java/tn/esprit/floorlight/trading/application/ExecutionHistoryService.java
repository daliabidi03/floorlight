package tn.esprit.floorlight.trading.application;

import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.domain.ExecutionHistory;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryPage;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;

/**
 * Historique des transactions (TRD-05, ADR-012 D18) : les exécutions de l'utilisateur, tous
 * portefeuilles confondus ou un seul, filtrées par période, instrument, sens et type d'ordre.
 */
@Service
public class ExecutionHistoryService {

    /** Au plus une page de cette taille : de quoi exporter tout un historique d'exercice en CSV. */
    public static final int MAX_PAGE_SIZE = 5_000;

    private final ExecutionHistory history;
    private final PortfolioLedger portfolios;

    ExecutionHistoryService(ExecutionHistory history, PortfolioLedger portfolios) {
        this.history = history;
        this.portfolios = portfolios;
    }

    @Transactional(readOnly = true)
    public HistoryPage search(HistoryCriteria criteria, HistorySort sort, int page, int size) {
        requireOwnedPortfolio(criteria);
        if (criteria.from().isPresent()
                && criteria.to().isPresent()
                && !criteria.from().get().isBefore(criteria.to().get())) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "INVALID_PERIOD", "La date de début doit précéder la date de fin.");
        }
        return history.search(criteria, sort, page, size);
    }

    /** Un portefeuille demandé qui n'est pas le sien : 404, comme les autres routes d'un portefeuille. */
    void requireOwnedPortfolio(HistoryCriteria criteria) {
        criteria.portfolioId().ifPresent(portfolioId -> requireOwned(criteria.ownerId(), portfolioId));
    }

    private void requireOwned(UUID ownerId, UUID portfolioId) {
        if (portfolios.account(portfolioId, ownerId).isEmpty()) {
            throw new BusinessException(
                    Kind.NOT_FOUND,
                    "PORTFOLIO_NOT_FOUND",
                    "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
        }
    }
}
