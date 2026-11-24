package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.IntegrationTest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Glossaire central (EXT-08, CTX-02) : une seule source pour toutes les bulles « C'est quoi ? »,
 * lisible sans compte (les pages publiques en ont), en français simple, avec un exemple chiffré.
 */
@IntegrationTest
class GlossaryIntegrationTest {

    private static final int MINIMUM_TERMS = 80;

    /** Un fichier de code ou une fonction (« value_at_risk.py::historical_loss »). */
    private static final java.util.regex.Pattern TECHNICAL_NAME =
            java.util.regex.Pattern.compile("\\.(py|java|ts|tsx)\\b|::[a-z_]+");

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    private JsonNode terms() {
        MvcTestResult result = mockMvc.get().uri("/api/v1/glossary").exchange();
        assertThat(result).hasStatusOk();
        return jsonMapper.readTree(result.getResponse().getContentAsByteArray()).get("terms");
    }

    @Test
    void theGlossaryIsReadableWithoutAnAccountAndCanBeCached() {
        MvcTestResult result = mockMvc.get().uri("/api/v1/glossary").exchange();

        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader(HttpHeaders.CACHE_CONTROL)).contains("max-age");
    }

    @Test
    void everyTermHasADefinitionAndANumericExample() {
        JsonNode terms = terms();

        assertThat(terms.size()).isGreaterThanOrEqualTo(MINIMUM_TERMS);
        for (JsonNode term : terms) {
            assertThat(term.get("code").asString()).matches("[a-z0-9]+(-[a-z0-9]+)*");
            assertThat(term.get("term").asString()).isNotBlank();
            assertThat(term.get("definition").asString()).hasSizeGreaterThanOrEqualTo(10);
            assertThat(term.get("example").asString()).containsPattern("[0-9]");
            assertThat(term.get("category").asString()).isNotBlank();
        }
    }

    @Test
    void aCalculatedValueSaysHowWhatFromWhereAndAgainstWhichStandard() {
        JsonNode zScore = null;
        JsonNode sector = null;
        for (JsonNode term : terms()) {
            if (term.get("code").asString().equals("z-score")) {
                zScore = term;
            }
            if (term.get("code").asString().equals("isin")) {
                sector = term;
            }
        }

        // EXT-73 : comment on l'obtient, sur quelles données, d'où elles viennent, selon quelle norme
        assertThat(zScore).isNotNull();
        assertThat(zScore.get("method").asString()).contains("60 rendements");
        assertThat(zScore.get("data").asString()).isNotBlank();
        assertThat(zScore.get("source").asString()).contains("ai-service");
        assertThat(zScore.get("standard").asString()).contains("F-AI-07");
        assertThat(sector).isNotNull();
        assertThat(sector.get("standard").asString()).contains("ISO 6166");
    }

    /**
     * AUD-09 (EXT-240, ADR-107 D10) : chaque fiche répond à ses quatre questions, et les deux
     * méthodes d'explication de l'IA citent leur publication d'origine.
     */
    @Test
    void everyTermSaysHowWhatFromWhereAndAgainstWhichStandard() {
        List<String> incomplete = new ArrayList<>();
        JsonNode shap = null;
        JsonNode lime = null;
        for (JsonNode term : terms()) {
            String code = term.get("code").asString();
            for (String answer : List.of("method", "data", "source", "standard")) {
                if (term.get(answer).isNull() || term.get(answer).asString().isBlank()) {
                    incomplete.add(code + "." + answer);
                }
            }
            if (code.equals("shap-value")) {
                shap = term;
            }
            if (code.equals("lime")) {
                lime = term;
            }
        }

        assertThat(incomplete).isEmpty();
        // Une bulle ne montre jamais un nom de fichier ni de fonction du code (relecture n° 3)
        List<String> technical = new ArrayList<>();
        for (JsonNode term : terms()) {
            for (String answer : List.of("definition", "example", "method", "data", "source", "standard")) {
                if (TECHNICAL_NAME.matcher(term.get(answer).asString()).find()) {
                    technical.add(term.get("code").asString() + "." + answer);
                }
            }
        }
        assertThat(technical).isEmpty();
        assertThat(shap).isNotNull();
        assertThat(shap.get("standard").asString()).contains("Lundberg", "NeurIPS", "F-AI-05");
        assertThat(lime).isNotNull();
        assertThat(lime.get("standard").asString()).contains("Ribeiro", "KDD", "F-AI-05");
    }

    @Test
    void termsAreSortedAlphabeticallyForReading() {
        List<String> names = new ArrayList<>();
        terms().forEach(term -> names.add(term.get("term").asString()));

        assertThat(names).isSortedAccordingTo(java.text.Collator.getInstance(java.util.Locale.FRENCH));
    }

    @Test
    void theTermsOfTheCurrentScreensArePresent() {
        List<String> codes = new ArrayList<>();
        terms().forEach(term -> codes.add(term.get("code").asString()));

        assertThat(codes)
                .contains("rsi", "price-earnings", "yield-to-maturity", "policy-rate", "volatility", "real-delayed");
    }
}
