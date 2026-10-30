package tn.esprit.floorlight.market.infrastructure;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;
import org.springframework.web.socket.messaging.SessionUnsubscribeEvent;
import tn.esprit.floorlight.market.WatchedSymbolSource;

/**
 * Abonnements des navigateurs aux cotations ({@code /topic/quotes/<SYMBOL>}) : une fiche, un
 * tableau ou un ticket d'ordre ouvert. Suivis par connexion et par abonnement, oubliés à la
 * désinscription ou à la déconnexion.
 */
@Component
class StompQuoteSubscriptions implements WatchedSymbolSource {

    static final String QUOTES_TOPIC_PREFIX = "/topic/quotes/";

    /** Connexion → (abonnement → symbole). */
    private final Map<String, Map<String, String>> subscriptions = new ConcurrentHashMap<>();

    @EventListener
    void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor headers = StompHeaderAccessor.wrap(event.getMessage());
        String destination = headers.getDestination();
        String session = headers.getSessionId();
        String subscription = headers.getSubscriptionId();
        if (destination == null || session == null || subscription == null) {
            return;
        }
        if (destination.startsWith(QUOTES_TOPIC_PREFIX)) {
            subscriptions
                    .computeIfAbsent(session, key -> new ConcurrentHashMap<>())
                    .put(subscription, destination.substring(QUOTES_TOPIC_PREFIX.length()));
        }
    }

    @EventListener
    void onUnsubscribe(SessionUnsubscribeEvent event) {
        StompHeaderAccessor headers = StompHeaderAccessor.wrap(event.getMessage());
        String session = headers.getSessionId();
        String subscription = headers.getSubscriptionId();
        if (session == null || subscription == null) {
            return;
        }
        Map<String, String> ofSession = subscriptions.get(session);
        if (ofSession != null) {
            ofSession.remove(subscription);
        }
    }

    @EventListener
    void onDisconnect(SessionDisconnectEvent event) {
        subscriptions.remove(event.getSessionId());
    }

    @Override
    public Set<String> watchedSymbols() {
        return subscriptions.values().stream()
                .flatMap(ofSession -> ofSession.values().stream())
                .collect(Collectors.toUnmodifiableSet());
    }
}
