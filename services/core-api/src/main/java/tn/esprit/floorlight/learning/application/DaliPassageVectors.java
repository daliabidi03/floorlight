package tn.esprit.floorlight.learning.application;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.DaliEmbedder;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;

/**
 * Les vecteurs de sens des passages de Dali (ADR-078 D2), gardés en mémoire : environ 650
 * passages de 384 nombres, 1 Mo. Calculés par ai-service au démarrage, puis pour chaque passage
 * nouveau ou modifié (une leçon réécrite, un terme du glossaire ajouté) ; le calcul se fait à côté,
 * jamais pendant une question : un passage pas encore calculé se cherche par les mots seuls.
 */
@Component
class DaliPassageVectors {

    private static final Logger LOGGER = LoggerFactory.getLogger(DaliPassageVectors.class);
    /** Un lot par appel à ai-service : 32 passages, une à deux secondes sur son processeur. */
    static final int BATCH_SIZE = 32;
    /** Le texte d'un passage pour son vecteur : son titre et son début, comme e5 le lit le mieux. */
    static final int TEXT_LENGTH = 1_500;

    private record Stored(String text, float[] vector) {}

    private final DaliEmbedder embedder;
    private final Map<String, Stored> vectors = new ConcurrentHashMap<>();
    private final AtomicBoolean isRefreshing = new AtomicBoolean(false);
    /** Après un échec, ai-service n'est rappelé qu'au bout de cinq minutes : pas un appel par question. */
    static final Duration RETRY_AFTER = Duration.ofMinutes(5);

    private volatile Instant failedAt = Instant.MIN;

    DaliPassageVectors(DaliEmbedder embedder) {
        this.embedder = embedder;
    }

    /** Les passages donnés qui ont déjà leur vecteur, à jour de leur texte. */
    Map<Passage, float[]> of(List<Passage> passages) {
        Map<Passage, float[]> known = new LinkedHashMap<>();
        for (Passage passage : passages) {
            Stored stored = vectors.get(passage.id());
            if (stored != null && stored.text().equals(textOf(passage))) {
                known.put(passage, stored.vector());
            }
        }
        return known;
    }

    /** Lance le calcul des vecteurs manquants à côté, s'il ne tourne pas déjà ; ne bloque jamais. */
    void refreshInBackground(List<Passage> passages) {
        boolean isWaitingAfterFailure = Instant.now().isBefore(failedAt.plus(RETRY_AFTER));
        if (of(passages).size() == passages.size()
                || isWaitingAfterFailure
                || !isRefreshing.compareAndSet(false, true)) {
            return;
        }
        Thread.ofVirtual().name("dali-vectors").start(() -> {
            try {
                refresh(passages);
            } finally {
                isRefreshing.set(false);
            }
        });
    }

    /** Calcule les vecteurs manquants ou périmés, lot par lot ; s'arrête au premier lot en échec. */
    int refresh(List<Passage> passages) {
        List<Passage> missing = passages.stream()
                .filter(passage -> !of(List.of(passage)).containsKey(passage))
                .toList();
        int computed = 0;
        for (int start = 0; start < missing.size(); start += BATCH_SIZE) {
            List<Passage> batch = missing.subList(start, Math.min(start + BATCH_SIZE, missing.size()));
            List<String> texts = new ArrayList<>(
                    batch.stream().map(DaliPassageVectors::textOf).toList());
            Optional<List<float[]>> result = embedder.passages(texts);
            if (result.isEmpty()) {
                failedAt = Instant.now();
                LOGGER.warn("vecteurs de sens de Dali : {} passages restent sans vecteur", missing.size() - computed);
                return computed;
            }
            for (int index = 0; index < batch.size(); index++) {
                vectors.put(
                        batch.get(index).id(),
                        new Stored(texts.get(index), result.get().get(index)));
            }
            computed += batch.size();
        }
        if (computed > 0) {
            LOGGER.info("vecteurs de sens de Dali : {} passages calculés", computed);
        }
        return computed;
    }

    static String textOf(Passage passage) {
        String text = passage.title() + ". " + passage.text();
        return text.length() <= TEXT_LENGTH ? text : text.substring(0, TEXT_LENGTH);
    }
}
