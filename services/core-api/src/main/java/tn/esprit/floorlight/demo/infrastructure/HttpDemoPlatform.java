package tn.esprit.floorlight.demo.infrastructure;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Profile;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.demo.domain.DemoClientPlan.PlannedPortfolio;
import tn.esprit.floorlight.demo.domain.DemoOrder;
import tn.esprit.floorlight.demo.domain.DemoPlatform;
import tn.esprit.floorlight.demo.domain.PendingDemoOrder;
import tn.esprit.floorlight.demo.domain.PortfolioView;
import tn.esprit.floorlight.identity.DemoClients;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Le client de démonstration appelle l'API de la plateforme comme le fait l'écran Trader, avec son
 * jeton d'accès (ADR-017) : mêmes contrôles, mêmes limites, même modèle d'exécution, même audit.
 */
@Component
@Profile(DemoReplayProfile.NAME)
class HttpDemoPlatform implements DemoPlatform {

    private static final String IDEMPOTENCY_HEADER = "Idempotency-Key";
    /** Ordres encore en attente : ce que le client peut annuler. */
    private static final Set<String> WAITING = Set.of("PENDING", "PARTIALLY_FILLED");

    private final RestClient client;
    private final DemoClients clients;

    HttpDemoPlatform(@Qualifier("demoPlatformRestClient") RestClient client, DemoClients clients) {
        this.client = client;
        this.clients = clients;
    }

    record OpenPortfolioRequest(String name, String referenceCurrency, String initialCapital) {}

    record PortfolioPayload(UUID id, String referenceCurrency, String cash, String totalValue) {}

    record PositionPayload(String symbol, String quantity) {}

    record LimitPayload(String kind, String target, String threshold, String severity) {}

    record ReplaceLimitsRequest(List<LimitPayload> rules) {}

    record PlaceOrderRequest(
            UUID portfolioId,
            String symbol,
            String side,
            String orderType,
            String quantity,
            String limitPrice,
            String stopPrice,
            String timeInForce,
            String stopLossPrice,
            String takeProfitPrice,
            String trailingPercent) {}

    record OrderPayload(UUID id, String status, Instant createdAt) {}

    record ProblemPayload(String code) {}

    @Override
    public UUID openPortfolio(UUID clientId, PlannedPortfolio portfolio) {
        PortfolioPayload opened = client.post()
                .uri("/api/v1/portfolios")
                .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                .body(new OpenPortfolioRequest(
                        portfolio.name(),
                        portfolio.currency(),
                        portfolio.initialCapital().toPlainString()))
                .retrieve()
                .body(PortfolioPayload.class);
        return Objects.requireNonNull(opened, "portefeuille ouvert sans réponse")
                .id();
    }

    @Override
    public void replaceRiskLimits(UUID clientId, UUID portfolioId, List<RiskLimit> limits) {
        client.put()
                .uri("/api/v1/portfolios/{portfolioId}/risk-limits", portfolioId)
                .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                .body(new ReplaceLimitsRequest(limits.stream()
                        .map(limit ->
                                new LimitPayload(limit.kind(), limit.target(), limit.threshold(), limit.severity()))
                        .toList()))
                .retrieve()
                .toBodilessEntity();
    }

    @Override
    public PortfolioView portfolio(UUID clientId, UUID portfolioId) {
        String token = clients.accessToken(clientId);
        PortfolioPayload portfolio = client.get()
                .uri("/api/v1/portfolios/{portfolioId}", portfolioId)
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(PortfolioPayload.class);
        List<PositionPayload> positions = client.get()
                .uri("/api/v1/portfolios/{portfolioId}/positions?status=OPEN", portfolioId)
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(new ParameterizedTypeReference<List<PositionPayload>>() {});
        PortfolioPayload read = Objects.requireNonNull(portfolio, "portefeuille sans réponse");
        return new PortfolioView(
                read.id(),
                read.referenceCurrency(),
                new BigDecimal(read.cash()),
                new BigDecimal(read.totalValue()),
                Objects.requireNonNullElse(positions, List.<PositionPayload>of()).stream()
                        .map(position ->
                                new PortfolioView.Holding(position.symbol(), new BigDecimal(position.quantity())))
                        .toList());
    }

    @Override
    public List<PendingDemoOrder> pendingOrders(UUID clientId, UUID portfolioId) {
        List<OrderPayload> orders = client.get()
                .uri("/api/v1/orders?portfolioId={portfolioId}", portfolioId)
                .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                .retrieve()
                .body(new ParameterizedTypeReference<List<OrderPayload>>() {});
        return Objects.requireNonNullElse(orders, List.<OrderPayload>of()).stream()
                .filter(order -> WAITING.contains(order.status()))
                .map(order -> new PendingDemoOrder(order.id(), LocalDate.ofInstant(order.createdAt(), ZoneOffset.UTC)))
                .toList();
    }

    @Override
    public Placement place(UUID clientId, UUID portfolioId, DemoOrder order) {
        try {
            client.post()
                    .uri("/api/v1/orders")
                    .headers(headers -> {
                        headers.setBearerAuth(clients.accessToken(clientId));
                        headers.set(IDEMPOTENCY_HEADER, UUID.randomUUID().toString());
                    })
                    .body(requestOf(portfolioId, order))
                    .retrieve()
                    .toBodilessEntity();
            return Placement.accepted();
        } catch (HttpClientErrorException refused) {
            // Un refus de la plateforme (liquidités, limite bloquante, règle d'ordre) : réponse normale
            ProblemPayload problem = refused.getResponseBodyAs(ProblemPayload.class);
            return Placement.refused(
                    problem == null ? String.valueOf(refused.getStatusCode().value()) : problem.code());
        }
    }

    @Override
    public boolean cancel(UUID clientId, UUID orderId) {
        try {
            client.post()
                    .uri("/api/v1/orders/{orderId}/cancel", orderId)
                    .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (HttpClientErrorException.Conflict alreadyDone) {
            // Exécuté ou expiré entre la revue et l'annulation : plus rien à annuler
            return false;
        }
    }

    record IdentifiedPayload(UUID id) {}

    @Override
    public List<UUID> portfolios(UUID clientId) {
        List<IdentifiedPayload> portfolios = client.get()
                .uri("/api/v1/portfolios")
                .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                .retrieve()
                .body(new ParameterizedTypeReference<List<IdentifiedPayload>>() {});
        return Objects.requireNonNullElse(portfolios, List.<IdentifiedPayload>of()).stream()
                .map(IdentifiedPayload::id)
                .toList();
    }

    @Override
    public List<UUID> liveProtections(UUID clientId, UUID portfolioId) {
        List<IdentifiedPayload> protections = client.get()
                .uri("/api/v1/protections?portfolioId={portfolioId}", portfolioId)
                .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                .retrieve()
                .body(new ParameterizedTypeReference<List<IdentifiedPayload>>() {});
        return Objects.requireNonNullElse(protections, List.<IdentifiedPayload>of()).stream()
                .map(IdentifiedPayload::id)
                .toList();
    }

    @Override
    public boolean removeProtection(UUID clientId, UUID protectionId) {
        try {
            client.delete()
                    .uri("/api/v1/protections/{protectionId}", protectionId)
                    .headers(headers -> headers.setBearerAuth(clients.accessToken(clientId)))
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (HttpClientErrorException.Conflict alreadyTriggered) {
            // Déclenchée entre la liste et le retrait : plus rien à lever
            return false;
        }
    }

    private static PlaceOrderRequest requestOf(UUID portfolioId, DemoOrder order) {
        return new PlaceOrderRequest(
                portfolioId,
                order.symbol(),
                order.side().name(),
                order.type().name(),
                order.quantity().toPlainString(),
                plain(order.limitPrice()),
                plain(order.stopPrice()),
                order.validity().name(),
                plain(order.stopLossPrice()),
                plain(order.takeProfitPrice()),
                plain(order.trailingShare()));
    }

    private static String plain(BigDecimal value) {
        return value == null ? null : value.toPlainString();
    }
}
