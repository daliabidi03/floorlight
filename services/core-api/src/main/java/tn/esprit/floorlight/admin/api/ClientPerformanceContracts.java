package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.admin.domain.ClientPerformance;
import tn.esprit.floorlight.admin.domain.ClientPerformanceOverview;
import tn.esprit.floorlight.admin.domain.ClientPortfolio;

/** Contrats de l'écran « Clients et performances » (ADM-09) : montants en texte décimal. */
final class ClientPerformanceContracts {

    private ClientPerformanceContracts() {}

    record ClientPerformanceResponse(
            UUID clientId,
            String displayName,
            boolean isDemo,
            @Schema(example = "ACTIVE") String status,
            int portfolioCount,

            @Schema(description = "Valeur de tous ses portefeuilles, en USD au taux du moment", example = "41400.00")
            String totalValueUsd,

            @Schema(
                    description = "Capital de départ de tous ses portefeuilles, en USD au taux du moment",
                    example = "42000.00")
            String capitalUsd,

            @Schema(example = "-600.00") String profitUsd,

            @Schema(
                    description = "Gain / capital (F-ADM-01), 4 décimales ; absent sans portefeuille",
                    example = "-0.0143",
                    nullable = true)
            String returnRatio,

            @Schema(description = "Faux si un cours ou un taux manque : valeur estimée")
            boolean isValuationComplete,

            @Schema(description = "Ordres des 30 derniers jours")
            long recentOrders,

            @Schema(description = "Dernière connexion ou dernier ordre", nullable = true)
            Instant lastActivityAt,

            long openRiskAlerts) {

        static ClientPerformanceResponse of(ClientPerformance client) {
            return new ClientPerformanceResponse(
                    client.clientId(),
                    client.displayName(),
                    client.isDemo(),
                    client.status(),
                    client.portfolios().size(),
                    client.totalValueUsd().toPlainString(),
                    client.capitalUsd().toPlainString(),
                    client.profitUsd().toPlainString(),
                    plain(client.returnRatio()),
                    client.isValuationComplete(),
                    client.recentOrders(),
                    client.lastActivityAt(),
                    client.openRiskAlerts());
        }
    }

    record ClientOverviewResponse(
            @Schema(description = "Clients retenus par le filtre")
            long clients,

            @Schema(description = "Dont avec au moins un portefeuille")
            long withPortfolio,

            long inProfit,
            long inLoss,

            @Schema(description = "Rendement médian", example = "0.0125", nullable = true)
            String medianReturn) {

        static ClientOverviewResponse of(ClientPerformanceOverview overview) {
            return new ClientOverviewResponse(
                    overview.clients(),
                    overview.withPortfolio(),
                    overview.inProfit(),
                    overview.inLoss(),
                    plain(overview.medianReturn()));
        }
    }

    record ClientPerformancePageResponse(
            List<ClientPerformanceResponse> items,
            int page,
            int size,
            long totalCount,
            ClientOverviewResponse overview,

            @Schema(description = "Instant du calcul : cours et taux de ce moment")
            Instant computedAt) {}

    record ClientPortfolioResponse(
            UUID portfolioId,
            String name,
            @Schema(example = "TND") String currency,
            String initialCapital,
            String totalValue,
            String profitSinceStart,
            @Schema(nullable = true) String returnRatio,
            boolean isValuationComplete,
            int openPositionCount) {

        static ClientPortfolioResponse of(ClientPortfolio portfolio) {
            return new ClientPortfolioResponse(
                    portfolio.id(),
                    portfolio.name(),
                    portfolio.currency(),
                    portfolio.initialCapital().toPlainString(),
                    portfolio.totalValue().toPlainString(),
                    portfolio.profitSinceStart().toPlainString(),
                    portfolio.returnRatio().map(BigDecimal::toPlainString).orElse(null),
                    portfolio.isValuationComplete(),
                    portfolio.openPositionCount());
        }
    }

    record ClientPerformanceDetailResponse(
            ClientPerformanceResponse client, List<ClientPortfolioResponse> portfolios, Instant computedAt) {}

    private static String plain(BigDecimal value) {
        return value == null ? null : value.toPlainString();
    }
}
