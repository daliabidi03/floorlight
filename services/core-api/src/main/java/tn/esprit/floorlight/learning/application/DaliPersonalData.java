package tn.esprit.floorlight.learning.application;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.shared.PersonalDataSection;
import tools.jackson.databind.json.JsonMapper;

/**
 * Section « dali » de l'export des données personnelles (SEC-05, EXT-116) : chaque conversation,
 * son titre, ses dates, et chaque échange, question et réponse telles qu'elles ont été rendues.
 */
@Component
class DaliPersonalData implements PersonalDataSection {

    private final DaliHistory history;
    private final JsonMapper jsonMapper;

    DaliPersonalData(DaliHistory history, JsonMapper jsonMapper) {
        this.history = history;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public String name() {
        return "dali";
    }

    @Override
    public Object exportFor(UUID userId) {
        return history.everythingOf(userId).stream()
                .map(opened -> {
                    Map<String, Object> conversation = new LinkedHashMap<>();
                    conversation.put("title", opened.summary().title());
                    conversation.put("createdAt", opened.summary().createdAt().toString());
                    conversation.put("updatedAt", opened.summary().updatedAt().toString());
                    conversation.put(
                            "exchanges",
                            opened.exchanges().stream()
                                    .map(exchange -> Map.of(
                                            "askedAt", exchange.askedAt().toString(),
                                            "question", exchange.question(),
                                            "answer", jsonMapper.readTree(exchange.answer())))
                                    .toList());
                    return conversation;
                })
                .toList();
    }
}
