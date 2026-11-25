package tn.esprit.floorlight.portfolio.infrastructure;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * Les résultats d'un calcul pur gardés un court moment, par requête identique, avec un seul calcul à
 * la fois pour une même requête (AUD-21, EXT-241). Sous charge, le tableau de bord, la page d'un
 * portefeuille et leurs rechargements demandaient chacun la même courbe à market-engine : les appels
 * s'empilaient jusqu'au délai du gateway (504). Un échec n'est jamais gardé : la demande suivante
 * recalcule.
 *
 * @param <K> la requête, comparée par valeur (un record)
 * @param <V> son résultat
 */
final class RecentResults<K, V> {

    /** Au-delà, les résultats périmés sont retirés à la prochaine écriture : la mémoire reste bornée. */
    private static final int MAXIMUM_ENTRIES = 1_000;

    private final Duration lifetime;
    private final Clock clock;
    private final ConcurrentHashMap<K, Entry<V>> entries = new ConcurrentHashMap<>();

    private record Entry<V>(CompletableFuture<V> result, Instant computedAt) {}

    RecentResults(Duration lifetime, Clock clock) {
        this.lifetime = lifetime;
        this.clock = clock;
    }

    /** Le résultat gardé s'il est récent ; sinon celui du calcul, fait une seule fois pour tous. */
    V get(K request, Supplier<V> calculation) {
        Instant now = clock.instant();
        CompletableFuture<V> mine = new CompletableFuture<>();
        Entry<V> entry = entries.compute(request, (key, kept) -> isUsable(kept, now) ? kept : new Entry<>(mine, now));
        if (entry.result() == mine) {
            calculate(request, entry, calculation);
        }
        try {
            return entry.result().join();
        } catch (CompletionException failure) {
            if (failure.getCause() instanceof RuntimeException cause) {
                throw cause;
            }
            if (failure.getCause() instanceof Error cause) {
                throw cause;
            }
            throw failure;
        }
    }

    private void calculate(K request, Entry<V> entry, Supplier<V> calculation) {
        try {
            entry.result().complete(calculation.get());
            removeStaleWhenFull();
        } catch (RuntimeException | Error failure) {
            // Tout échec, même une Error, libère ceux qui attendent : jamais d'attente sans fin
            entries.remove(request, entry);
            entry.result().completeExceptionally(failure);
        }
    }

    private boolean isUsable(Entry<V> kept, Instant now) {
        return kept != null
                && !kept.result().isCompletedExceptionally()
                && kept.computedAt().plus(lifetime).isAfter(now);
    }

    private void removeStaleWhenFull() {
        if (entries.size() > MAXIMUM_ENTRIES) {
            Instant now = clock.instant();
            entries.values().removeIf(kept -> kept.result().isDone() && !isUsable(kept, now));
        }
    }
}
