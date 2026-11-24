package tn.esprit.floorlight.admin.application;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.admin.domain.ClientPerformance;
import tn.esprit.floorlight.admin.domain.ClientPerformancePage;
import tn.esprit.floorlight.admin.domain.ClientPerformanceSort;
import tn.esprit.floorlight.admin.domain.ClientPerformances;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.ClientPortfolio;
import tn.esprit.floorlight.admin.domain.UsdRates;
import tn.esprit.floorlight.identity.ClientAccounts;
import tn.esprit.floorlight.identity.ClientAccounts.ClientAccount;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.portfolio.PortfolioValues;
import tn.esprit.floorlight.portfolio.PortfolioValues.PortfolioValue;
import tn.esprit.floorlight.risk.OpenRiskAlerts;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.OrderActivity;

/**
 * Les clients et leurs performances (ADM-09), à l'instant de la demande : comptes, portefeuilles
 * au cours du moment, ordres des 30 derniers jours, alertes ouvertes. Quatre lectures, quel que
 * soit le nombre de clients.
 */
@Service
public class ClientPerformanceService {

    static final Duration RECENT_ORDERS_WINDOW = Duration.ofDays(30);
    static final String USD = "USD";
    static final int MAX_PAGE_SIZE = 100;

    private final ClientAccounts clients;
    private final PortfolioValues portfolios;
    private final OrderActivity orders;
    private final OpenRiskAlerts alerts;
    private final ExchangeRates rates;
    private final Clock clock;

    ClientPerformanceService(
            ClientAccounts clients,
            PortfolioValues portfolios,
            OrderActivity orders,
            OpenRiskAlerts alerts,
            ExchangeRates rates,
            Clock clock) {
        this.clients = clients;
        this.portfolios = portfolios;
        this.orders = orders;
        this.alerts = alerts;
        this.rates = rates;
        this.clock = clock;
    }

    public ClientPerformancePage page(
            ClientPopulation population, String search, ClientPerformanceSort sort, int page, int size) {
        return ClientPerformances.select(
                all(), population, search, sort, Math.max(page, 0), Math.clamp(size, 1, MAX_PAGE_SIZE));
    }

    /** Les clients d'une population, chacun avec ses performances du moment (ADM-11). */
    public List<ClientPerformance> clients(ClientPopulation population) {
        return all().stream()
                .filter(client -> population.includes(client.isDemo(), client.isTestAccount()))
                .toList();
    }

    public ClientPerformance client(UUID clientId) {
        return all().stream()
                .filter(client -> client.clientId().equals(clientId))
                .findFirst()
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "CLIENT_NOT_FOUND", "Aucun client ne porte l'identifiant " + clientId + "."));
    }

    private List<ClientPerformance> all() {
        Map<UUID, List<ClientPortfolio>> portfoliosByOwner = portfolios.all().stream()
                .collect(Collectors.groupingBy(
                        PortfolioValue::ownerId,
                        Collectors.mapping(ClientPerformanceService::toClientPortfolio, Collectors.toList())));
        Map<UUID, OrderActivity.Activity> activity =
                orders.byOwner(clock.instant().minus(RECENT_ORDERS_WINDOW));
        Map<UUID, Long> openAlerts = alerts.countByOwner();
        UsdRates usdRates = currency -> rates.rate(currency, USD).map(ExchangeRate::rate);
        return clients.all().stream()
                .map(account -> ClientPerformance.of(
                        clientOf(account, activity.get(account.id()), openAlerts.getOrDefault(account.id(), 0L)),
                        portfoliosByOwner.getOrDefault(account.id(), List.of()),
                        usdRates))
                .toList();
    }

    private static ClientPerformance.Client clientOf(
            ClientAccount account, OrderActivity.Activity activity, long openAlerts) {
        return new ClientPerformance.Client(
                account.id(),
                account.displayName(),
                account.isDemo(),
                account.status(),
                account.lastLoginAt(),
                activity == null ? 0 : activity.recentOrders(),
                activity == null ? null : activity.lastOrderAt(),
                openAlerts,
                account.isTestAccount());
    }

    private static ClientPortfolio toClientPortfolio(PortfolioValue value) {
        return new ClientPortfolio(
                value.portfolioId(),
                value.name(),
                value.referenceCurrency(),
                value.initialCapital(),
                value.totalValue(),
                value.profitSinceStart(),
                value.isValuationComplete(),
                value.openPositionCount());
    }
}
