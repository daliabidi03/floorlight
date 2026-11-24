package tn.esprit.floorlight.trading;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Ce qu'il faut dire au propriétaire d'un ordre (EXT-53) : exécuté, rejeté, suspendu par un changement de
 * mode du moteur (ADR-107 D2), ou stop déclenché. Publié
 * dans la transaction de l'ordre ; les notifications l'écoutent après sa validation (ADR-052 D2).
 *
 * @param price prix moyen d'exécution, ou seuil du stop ; nul pour un rejet
 * @param currency devise de l'instrument ; nulle pour un rejet
 * @param detail la raison d'un rejet ou d'une suspension, ou la protection déclenchée ({@code STOP_LOSS}, {@code
 *     TAKE_PROFIT}, {@code TRAILING_STOP}, {@code STOP}) ; nul pour une exécution
 */
public record OrderNotice(
        UUID ownerId,
        UUID portfolioId,
        String symbol,
        Kind kind,
        boolean isBuy,
        BigDecimal quantity,
        BigDecimal price,
        String currency,
        String detail,
        Instant at) {

    public enum Kind {
        EXECUTED,
        REJECTED,
        SUSPENDED,
        STOP_TRIGGERED
    }
}
