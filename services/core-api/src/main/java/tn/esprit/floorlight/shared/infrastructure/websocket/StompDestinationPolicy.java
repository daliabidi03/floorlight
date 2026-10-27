package tn.esprit.floorlight.shared.infrastructure.websocket;

import java.util.Collection;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Qui peut s'abonner à quoi (SEC-06, ADR-002 D4). Liste fermée : toute autre destination est refusée.
 *
 * <ul>
 *   <li>{@code /topic/quotes/<SYMBOLE>} et {@code /topic/market-status} : permission {@code market:read} ;
 *   <li>{@code /user/queue/…} : tout utilisateur connecté, qui ne reçoit que ses propres messages
 *       (Spring les adresse à sa session).
 * </ul>
 */
final class StompDestinationPolicy {

    static final String MARKET_READ = "market:read";
    private static final Pattern QUOTES = Pattern.compile("^/topic/quotes/[A-Z0-9][A-Z0-9-]{0,19}$");
    private static final String MARKET_STATUS = "/topic/market-status";
    private static final Pattern USER_QUEUE = Pattern.compile("^/user/queue/[a-z][a-z-]{0,39}$");

    private StompDestinationPolicy() {}

    /** Raison du refus en français, ou vide si l'abonnement est permis. */
    static Optional<String> refusalReason(String destination, Collection<String> authorities) {
        if (destination == null) {
            return Optional.of("Destination absente.");
        }
        if (QUOTES.matcher(destination).matches() || MARKET_STATUS.equals(destination)) {
            return authorities.contains(MARKET_READ)
                    ? Optional.empty()
                    : Optional.of("Permission requise : " + MARKET_READ + ".");
        }
        if (USER_QUEUE.matcher(destination).matches()) {
            return Optional.empty();
        }
        return Optional.of("Destination inconnue : " + destination + ".");
    }
}
