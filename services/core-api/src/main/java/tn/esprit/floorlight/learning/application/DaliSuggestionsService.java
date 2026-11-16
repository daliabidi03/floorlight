package tn.esprit.floorlight.learning.application;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.learning.domain.DaliSuggestions;
import tools.jackson.databind.json.JsonMapper;

/** Les questions proposées par Dali sur chaque page (EXT-119), lues une fois dans le dépôt. */
@Service
public class DaliSuggestionsService {

    static final String SUGGESTIONS_RESOURCE = "dali/suggestions.json";

    private final DaliSuggestions suggestions;

    DaliSuggestionsService(JsonMapper jsonMapper) {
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

    /** Toutes les questions, pour le test qui vérifie que chacune a sa réponse. */
    public DaliSuggestions all() {
        return suggestions;
    }
}
