package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import tn.esprit.floorlight.learning.application.DaliAssistant.Reply;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;

/**
 * Les réponses fréquentes de Dali, gardées en mémoire (EXT-117, ADR-084) : la même question, sur la
 * même page, dans la même langue, pour les mêmes droits et sur les mêmes contenus reçoit la même
 * réponse, tout de suite et sans appeler le modèle. Seulement la première question d'une
 * conversation (une suite dépend de ce qui précède) et seulement une réponse rédigée à partir des
 * contenus du site ou de la finance générale : jamais une donnée personnelle, un refus ou une
 * demande de précision.
 */
class DaliAnswerCache {

    /** Au-delà, la réponse la moins récemment servie part la première. */
    static final int MAX_ENTRIES = 500;

    /** Une journée : le modèle peut avoir changé, une réponse se réécrit alors. */
    static final Duration TIME_TO_LIVE = Duration.ofHours(24);

    private static final Set<Kind> KEPT = Set.of(Kind.ANSWER, Kind.GENERAL);

    /** Ce qui fait qu'une réponse est la même : la question, la page, la langue, les droits, les contenus. */
    record Key(String question, String page, String language, String permissions, String role, int contentVersion) {

        static Key of(
                String message,
                String page,
                String language,
                Set<String> permissions,
                String role,
                List<Passage> passages) {
            return new Key(
                    normalized(message),
                    page,
                    language,
                    String.join(",", new TreeSet<>(permissions)),
                    role,
                    contentVersionOf(passages));
        }
    }

    private record Entry(Reply reply, Instant storedAt) {}

    private final Clock clock;
    private final Map<Key, Entry> entries = new LinkedHashMap<>(MAX_ENTRIES, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<Key, Entry> eldest) {
            return size() > MAX_ENTRIES;
        }
    };

    DaliAnswerCache(Clock clock) {
        this.clock = clock;
    }

    synchronized Optional<Reply> find(Key key) {
        Entry entry = entries.get(key);
        if (entry == null) {
            return Optional.empty();
        }
        if (entry.storedAt().plus(TIME_TO_LIVE).isBefore(clock.instant())) {
            entries.remove(key);
            return Optional.empty();
        }
        return Optional.of(entry.reply());
    }

    synchronized void keep(Key key, Reply reply) {
        if (isKept(reply)) {
            entries.put(key, new Entry(reply, clock.instant()));
        }
    }

    synchronized int size() {
        return entries.size();
    }

    /** Une réponse rédigée par le modèle, à partir de nos contenus ou de la finance générale. */
    static boolean isKept(Reply reply) {
        return reply.written().isModel() && KEPT.contains(reply.answer().kind());
    }

    /** « C'est quoi la VaR ? » et « c'est quoi  la var » : la même question. */
    static String normalized(String message) {
        return message.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").replaceAll("[\\s?!.…]+$", "");
    }

    /** Les contenus ont changé (un passage ajouté, un texte corrigé) : les réponses gardées ne valent plus. */
    static int contentVersionOf(List<Passage> passages) {
        int version = 1;
        for (Passage passage : passages) {
            version = 31 * version + passage.id().hashCode();
            version = 31 * version + passage.text().hashCode();
        }
        return version;
    }
}
