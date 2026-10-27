package tn.esprit.floorlight.market.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Limite de débit vers le navigateur (ADR-002 D5) : au plus une cotation par symbole et par
 * intervalle (250 ms, soit 4 par seconde). Une cotation arrivée trop tôt n'est pas perdue : elle
 * est mise de côté et envoyée à la fin de l'intervalle ; si une autre arrive entre-temps, seule la
 * plus récente part (le navigateur affiche un prix, pas une file d'attente).
 */
public final class QuoteThrottle {

    private final Duration minimumInterval;
    private final Map<String, Instant> lastSentAt = new HashMap<>();
    private final Map<String, Quote> pending = new HashMap<>();

    public QuoteThrottle(Duration minimumInterval) {
        this.minimumInterval = minimumInterval;
    }

    /** Résultat : envoyer maintenant, ou mettre de côté jusqu'à {@code sendAt}. */
    public sealed interface Decision {
        record SendNow(Quote quote) implements Decision {}

        /** {@code isAlreadyScheduled} : un envoi différé est déjà prévu pour ce symbole. */
        record Deferred(Instant sendAt, boolean isAlreadyScheduled) implements Decision {}
    }

    public synchronized Decision offer(Quote quote, Instant now) {
        Instant last = lastSentAt.get(quote.symbol());
        if (last == null || !now.isBefore(last.plus(minimumInterval))) {
            lastSentAt.put(quote.symbol(), now);
            pending.remove(quote.symbol());
            return new Decision.SendNow(quote);
        }
        boolean isAlreadyScheduled = pending.containsKey(quote.symbol());
        pending.put(quote.symbol(), quote);
        return new Decision.Deferred(last.plus(minimumInterval), isAlreadyScheduled);
    }

    /** À la fin de l'intervalle : la cotation mise de côté pour ce symbole, s'il y en a une. */
    public synchronized Optional<Quote> releasePending(String symbol, Instant now) {
        Quote quote = pending.remove(symbol);
        if (quote != null) {
            lastSentAt.put(symbol, now);
        }
        return Optional.ofNullable(quote);
    }
}
