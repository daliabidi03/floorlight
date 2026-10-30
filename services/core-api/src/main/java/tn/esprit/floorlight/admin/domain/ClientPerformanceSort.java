package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;

/** Ordre de la liste des clients ; ceux sans rendement ni activité viennent toujours en dernier. */
public enum ClientPerformanceSort {
    RETURN_DESC,
    RETURN_ASC,
    VALUE_DESC,
    ACTIVITY_DESC,
    NAME_ASC;

    private static final Comparator<ClientPerformance> BY_NAME = Comparator.comparing(
                    ClientPerformance::displayName, String.CASE_INSENSITIVE_ORDER)
            .thenComparing(ClientPerformance::clientId);

    public Comparator<ClientPerformance> comparator() {
        Comparator<ClientPerformance> order = switch (this) {
            case RETURN_DESC ->
                Comparator.comparing(
                        ClientPerformance::returnRatio, Comparator.nullsLast(Comparator.<BigDecimal>reverseOrder()));
            case RETURN_ASC ->
                Comparator.comparing(
                        ClientPerformance::returnRatio, Comparator.nullsLast(Comparator.<BigDecimal>naturalOrder()));
            case VALUE_DESC -> Comparator.comparing(ClientPerformance::totalValueUsd, Comparator.reverseOrder());
            case ACTIVITY_DESC ->
                Comparator.comparing(
                        ClientPerformance::lastActivityAt, Comparator.nullsLast(Comparator.<Instant>reverseOrder()));
            case NAME_ASC -> BY_NAME;
        };
        return order.thenComparing(BY_NAME);
    }
}
