package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Performance d'un client (ADM-09, docs/formules.md F-ADM-01) : la valeur et le capital de chacun
 * de ses portefeuilles, convertis en dollars au taux du moment, puis additionnés ; son rendement
 * est le gain total rapporté au capital total. Convertir valeur et capital au même taux compare
 * des portefeuilles de devises différentes sans mêler leur performance à celle des changes.
 *
 * @param returnRatio nul sans portefeuille valorisable
 * @param isValuationComplete faux si un cours ou un taux manque (valeur estimée, ou portefeuille
 *     sans taux vers le dollar laissé de côté)
 * @param recentOrders ordres des 30 derniers jours
 * @param lastActivityAt dernière connexion ou dernier ordre, nul s'il n'y en a jamais eu
 * @param isTestAccount compte d'un parcours automatique (AUD-28)
 */
public record ClientPerformance(
        UUID clientId,
        String displayName,
        boolean isDemo,
        String status,
        List<ClientPortfolio> portfolios,
        BigDecimal totalValueUsd,
        BigDecimal capitalUsd,
        BigDecimal profitUsd,
        BigDecimal returnRatio,
        boolean isValuationComplete,
        long recentOrders,
        Instant lastActivityAt,
        long openRiskAlerts,
        boolean isTestAccount) {

    /** Cents de dollar. */
    static final int USD_SCALE = 2;

    public ClientPerformance {
        portfolios = List.copyOf(portfolios);
    }

    /** Un client qui n'est pas un compte de parcours. */
    public ClientPerformance(
            UUID clientId,
            String displayName,
            boolean isDemo,
            String status,
            List<ClientPortfolio> portfolios,
            BigDecimal totalValueUsd,
            BigDecimal capitalUsd,
            BigDecimal profitUsd,
            BigDecimal returnRatio,
            boolean isValuationComplete,
            long recentOrders,
            Instant lastActivityAt,
            long openRiskAlerts) {
        this(
                clientId,
                displayName,
                isDemo,
                status,
                portfolios,
                totalValueUsd,
                capitalUsd,
                profitUsd,
                returnRatio,
                isValuationComplete,
                recentOrders,
                lastActivityAt,
                openRiskAlerts,
                false);
    }

    /** Ce que le calcul sait du client, en plus de ses portefeuilles. */
    public record Client(
            UUID id,
            String displayName,
            boolean isDemo,
            String status,
            Instant lastLoginAt,
            long recentOrders,
            Instant lastOrderAt,
            long openRiskAlerts,
            boolean isTestAccount) {

        /** Un client qui n'est pas un compte de parcours. */
        public Client(
                UUID id,
                String displayName,
                boolean isDemo,
                String status,
                Instant lastLoginAt,
                long recentOrders,
                Instant lastOrderAt,
                long openRiskAlerts) {
            this(id, displayName, isDemo, status, lastLoginAt, recentOrders, lastOrderAt, openRiskAlerts, false);
        }
    }

    public static ClientPerformance of(Client client, List<ClientPortfolio> portfolios, UsdRates rates) {
        BigDecimal value = BigDecimal.ZERO;
        BigDecimal capital = BigDecimal.ZERO;
        boolean isComplete = true;
        for (ClientPortfolio portfolio : portfolios) {
            Optional<BigDecimal> rate = rates.toUsd(portfolio.currency());
            if (rate.isEmpty()) {
                isComplete = false;
                continue;
            }
            value = value.add(portfolio.totalValue().multiply(rate.get()));
            capital = capital.add(portfolio.initialCapital().multiply(rate.get()));
            isComplete &= portfolio.isValuationComplete();
        }
        BigDecimal valueUsd = value.setScale(USD_SCALE, RoundingMode.HALF_EVEN);
        BigDecimal capitalUsd = capital.setScale(USD_SCALE, RoundingMode.HALF_EVEN);
        BigDecimal profitUsd = valueUsd.subtract(capitalUsd);
        BigDecimal returnRatio = capital.signum() == 0
                ? null
                : value.subtract(capital).divide(capital, ClientPortfolio.RATIO_SCALE, RoundingMode.HALF_EVEN);
        Instant lastActivity = Stream.of(client.lastLoginAt(), client.lastOrderAt())
                .filter(Objects::nonNull)
                .max(Instant::compareTo)
                .orElse(null);
        return new ClientPerformance(
                client.id(),
                client.displayName(),
                client.isDemo(),
                client.status(),
                portfolios,
                valueUsd,
                capitalUsd,
                profitUsd,
                returnRatio,
                isComplete,
                client.recentOrders(),
                lastActivity,
                client.openRiskAlerts(),
                client.isTestAccount());
    }

    public Optional<BigDecimal> returnRatioIfKnown() {
        return Optional.ofNullable(returnRatio);
    }
}
