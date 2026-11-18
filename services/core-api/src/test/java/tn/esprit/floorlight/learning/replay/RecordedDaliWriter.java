package tn.esprit.floorlight.learning.replay;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import tn.esprit.floorlight.learning.domain.DaliPrompt;
import tn.esprit.floorlight.learning.domain.DaliWriter;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le modèle joué à partir des réponses enregistrées lors de la mesure finale (EXT-120) : aucune
 * requête ne part vers un fournisseur. Une demande retrouve sa réponse par son étape et sa
 * question, dans l'ordre de l'enregistrement : le prompt peut contenir une donnée vivante (le prix de
 * l'écran ouvert) qui change d'une exécution à l'autre. Une demande sans réponse enregistrée est
 * comptée : elle signale un prompt changé, à enregistrer de nouveau.
 */
public final class RecordedDaliWriter implements DaliWriter {

    private record Key(String stage, String question) {}

    private final Map<Key, Deque<String>> answers = new HashMap<>();
    private final List<String> missing = new ArrayList<>();
    private boolean isRewriteRefused;

    private RecordedDaliWriter() {}

    /** Les réponses d'un fichier JSONL écrit par core-api pendant la mesure (DALI_MODEL_RECORD_FILE). */
    public static RecordedDaliWriter from(Path recording) {
        RecordedDaliWriter writer = new RecordedDaliWriter();
        JsonMapper json = JsonMapper.builder().build();
        try {
            for (String line : Files.readAllLines(recording, StandardCharsets.UTF_8)) {
                if (!line.isBlank()) {
                    JsonNode answer = json.readTree(line);
                    writer.answers
                            .computeIfAbsent(
                                    new Key(
                                            answer.get("stage").asString(),
                                            answer.get("question").asString()),
                                    key -> new ArrayDeque<>())
                            .add(answer.get("answer").asString());
                }
            }
        } catch (IOException failure) {
            throw new UncheckedIOException(failure);
        }
        return writer;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public synchronized Optional<String> write(DaliPrompt.Request request) {
        if (isRewriteRefused && DaliPrompt.REWRITE_STAGE.equals(request.stage())) {
            return Optional.empty();
        }
        Deque<String> recorded = answers.get(new Key(request.stage(), request.question()));
        if (recorded == null || recorded.isEmpty()) {
            missing.add(request.stage() + " : " + request.question());
            return Optional.empty();
        }
        return Optional.of(recorded.poll());
    }

    /**
     * Un tour cité grâce à la recherche par le sens (ai-service, absent des tests) lit ici d'autres
     * passages qu'en vrai : il peut demander une réécriture qui n'a jamais eu lieu. Une réécriture
     * s'enregistre sans la question du tour ; elle ne doit pas être prise à un autre tour. Refusée,
     * Dali garde sa réponse de repli, comme sans quota.
     */
    public synchronized void refuseRewrites(boolean isRewriteRefused) {
        this.isRewriteRefused = isRewriteRefused;
    }

    /** Les demandes sans réponse enregistrée : vide quand le prompt n'a pas changé d'étapes. */
    public synchronized List<String> missing() {
        return List.copyOf(missing);
    }
}
