package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** AUD-25 : l'écran nomme chez qui part une question, lu dans l'adresse configurée (ADR-107 D11). */
class DaliModelProviderTest {

    @Test
    void groqIsNamedAndExternal() {
        assertThat(DaliModelProvider.ofBaseUrl("https://api.groq.com/openai/v1"))
                .contains(new DaliModelProvider("Groq", true));
    }

    @Test
    void aModelOnThisMachineIsNotExternal() {
        assertThat(DaliModelProvider.ofBaseUrl("http://host.docker.internal:11434/v1"))
                .contains(new DaliModelProvider("host.docker.internal", false));
        assertThat(DaliModelProvider.ofBaseUrl("http://localhost:11434/v1"))
                .contains(new DaliModelProvider("localhost", false));
    }

    @Test
    void anUnknownProviderIsNamedByItsHost() {
        assertThat(DaliModelProvider.ofBaseUrl("https://LLM.Example.org/v1"))
                .contains(new DaliModelProvider("llm.example.org", true));
    }

    @Test
    void noAddressMeansNoProvider() {
        assertThat(DaliModelProvider.ofBaseUrl("")).isEmpty();
        assertThat(DaliModelProvider.ofBaseUrl("   ")).isEmpty();
        assertThat(DaliModelProvider.ofBaseUrl(null)).isEmpty();
        assertThat(DaliModelProvider.ofBaseUrl("pas une adresse")).isEmpty();
    }
}
