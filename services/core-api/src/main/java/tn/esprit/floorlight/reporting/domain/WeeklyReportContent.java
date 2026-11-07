package tn.esprit.floorlight.reporting.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Ce que le rapport a lu, figé à sa production. Montants en texte, comme dans toute l'API ; les
 * valeurs absentes sont nulles, jamais remplacées par zéro. Sert aussi de corps à la rédaction du
 * PDF.
 *
 * @param marketMode mode du moteur de marché pendant le calcul
 * @param hasSyntheticHistory une partie de l'historique est synthétique
 * @param isDemoAccount le compte est un compte de démonstration
 */
public record WeeklyReportContent(
        String portfolioName,
        String referenceCurrency,
        LocalDate firstDay,
        LocalDate lastDay,
        Instant generatedAt,
        String marketMode,
        boolean hasSyntheticHistory,
        boolean isDemoAccount,
        Summary summary,
        List<PositionRow> positions,
        int positionCount,
        Orders orders,
        Risk risk) {

    /** Une borne au tableau du PDF : le total reste dit à côté. */
    public static final int MAX_POSITIONS = 15;

    public static final int MAX_ORDERS = 25;

    public WeeklyReportContent {
        positions = List.copyOf(positions);
    }

    /**
     * @param totalValue valeur au moment du rapport
     * @param openingValue valeur à la dernière séance avant la semaine
     * @param closingValue valeur à la dernière séance de la semaine
     */
    public record Summary(
            String totalValue,
            String cash,
            boolean isValuationComplete,
            Double openingValue,
            Double closingValue,
            Double weekReturn,
            String benchmarkName,
            Double benchmarkReturn,
            String feesPaid) {}

    public record PositionRow(
            String symbol, String quantity, String currency, String marketValue, String unrealizedPnl) {}

    public record Orders(int executedCount, int buyCount, int sellCount, int automaticCount, List<OrderRow> rows) {

        public Orders {
            rows = List.copyOf(rows);
        }
    }

    public record OrderRow(
            Instant executedAt,
            String symbol,
            boolean isBuy,
            String quantity,
            String price,
            String currency,
            boolean isAutomatic) {}

    public record Risk(
            String status,
            Double historicalVar,
            Double annualizedVolatility,
            Double maxDrawdown,
            boolean hasSyntheticHistory,
            List<AlertRow> alerts) {

        public Risk {
            alerts = List.copyOf(alerts);
        }
    }

    public record AlertRow(Instant openedAt, String message, boolean isStillOpen) {}
}
