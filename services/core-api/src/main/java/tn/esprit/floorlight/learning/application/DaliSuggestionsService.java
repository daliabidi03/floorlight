package tn.esprit.floorlight.learning.application;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.learning.domain.DaliModelProvider;
import tn.esprit.floorlight.learning.domain.DaliSuggestions;
import tn.esprit.floorlight.learning.domain.DaliWriter;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ce que Dali montre avant la première question : les questions proposées sur chaque page (EXT-119),
 * lues une fois dans le dépôt, et chez qui part une question (AUD-25).
 */
@Service
public class DaliSuggestionsService {

    static final String SUGGESTIONS_RESOURCE = "dali/suggestions.json";

    private final DaliSuggestions suggestions;
    private final DaliWriter writer;

    DaliSuggestionsService(JsonMapper jsonMapper, DaliWriter writer) {
        this.writer = writer;
        try (InputStream input = new ClassPathResource(SUGGESTIONS_RESOURCE).getInputStream()) {
            JsonSuggestions file = jsonMapper.readValue(input, JsonSuggestions.class);
            this.suggestions = new DaliSuggestions(file.defaultQuestions(), file.pages());
        } catch (IOException exception) {
            throw new UncheckedIOException("Questions de Dali illisibles : " + SUGGESTIONS_RESOURCE, exception);
        }
    }

    /** Le fichier tel qu'il est écrit : « default » est un mot réservé en Java. */
    record JsonSuggestions(@JsonProperty("default") List<String> defaultQuestions, Map<String, List<String>> pages) {}

    public List<String> forPage(String path) {
        return suggestions.forPage(path);
    }

    /** Le fournisseur du modèle de rédaction ; vide quand le moteur du site répond seul. */
    public Optional<DaliModelProvider> writerProvider() {
        return writer.provider();
    }

    /** Toutes les questions, pour le test qui vérifie que chacune a sa réponse. */
    public DaliSuggestions all() {
        return suggestions;
    }
}
