package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Les questions proposées sur une page (EXT-119) : la page, son motif, sinon les générales. */
class DaliSuggestionsTest {

    private static final List<String> DEFAULTS = List.of("a", "b", "c");
    private static final List<String> INSTRUMENT = List.of("rsi", "chandeliers", "page");
    private static final List<String> PLACES = List.of("places", "mic", "heures");

    private final DaliSuggestions suggestions =
            new DaliSuggestions(DEFAULTS, Map.of("/markets/:symbol", INSTRUMENT, "/markets/places", PLACES));

    @Test
    void aFixedAddressWinsOverAPattern() {
        assertThat(suggestions.forPage("/markets/places")).isEqualTo(PLACES);
        assertThat(suggestions.forPage("/markets/KO")).isEqualTo(INSTRUMENT);
    }

    @Test
    void anUnknownOrDeeperAddressGetsTheGeneralQuestions() {
        assertThat(suggestions.forPage("/nulle-part")).isEqualTo(DEFAULTS);
        assertThat(suggestions.forPage("/markets/KO/autre")).isEqualTo(DEFAULTS);
        assertThat(suggestions.forPage("")).isEqualTo(DEFAULTS);
    }
}
