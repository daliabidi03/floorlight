package tn.esprit.floorlight.learning.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliEngine;
import tn.esprit.floorlight.learning.domain.DaliEngine.Answer;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliEngine.Question;
import tn.esprit.floorlight.learning.domain.DaliLanguage;
import tn.esprit.floorlight.learning.domain.DaliPrompt;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.DaliWriter;
import tools.jackson.databind.json.JsonMapper;

/** Le modèle de rédaction ne reçoit que les passages d'une réponse tirée de nos contenus (ADR-074). */
class DaliServiceWrittenTest {

    private static final Passage LIMIT = new Passage(
            "glossary:limit-order",
            "GLOSSARY",
            "Ordre à cours limité",
            "À votre prix ou mieux.",
            "",
            "Le glossaire",
            DaliEngine.EVERYONE);
    private static final Passage PORTFOLIOS = new Passage(
            "data:portfolios",
            "DATA",
            "Vos portefeuilles",
            "« Croissance » : 10 250,00 USD.",
            "/portfolios",
            "Vos données",
            "portfolio:manage");

    /** Un modèle joué : il rend un texte fixe et garde ce qu'on lui a envoyé. */
    private static final class ScriptedWriter implements DaliWriter {
        private final String text;
        private final List<DaliPrompt.Request> received = new ArrayList<>();

        ScriptedWriter(String text) {
            this.text = text;
        }

        @Override
        public boolean isEnabled() {
            return true;
        }

        @Override
        public Optional<String> write(DaliPrompt.Request request) {
            received.add(request);
            return Optional.of(text);
        }
    }

    private static DaliService serviceWith(DaliWriter writer) {
        return new DaliService(
                mock(GlossaryQueries.class),
                mock(AcademyQueries.class),
                mock(DaliPersonalFacts.class),
                writer,
                JsonMapper.builder().build());
    }

    private static Answer answer(Kind kind, Passage best) {
        return new Answer(kind, best, List.of(), DaliLanguage.EN, List.of(), PersonalTopic.NONE);
    }

    @Test
    void anAnswerFromOurContentsIsRewrittenInTheLanguageOfTheQuestion() {
        ScriptedWriter writer = new ScriptedWriter("An order filled at your price or better.");

        DaliService.Written written =
                serviceWith(writer).written(Question.alone("what does limit order mean"), answer(Kind.ANSWER, LIMIT));

        assertThat(written.isModel()).isTrue();
        assertThat(written.text()).isEqualTo("An order filled at your price or better.");
        assertThat(writer.received.getFirst().user()).contains("Ordre à cours limité");
    }

    @Test
    void theAccountDataNeverLeavesForTheModel() {
        ScriptedWriter writer = new ScriptedWriter("anything");

        DaliService.Written written =
                serviceWith(writer).written(Question.alone("what is my balance"), answer(Kind.PERSONAL, PORTFOLIOS));

        assertThat(written.isModel()).isFalse();
        assertThat(writer.received).isEmpty();
    }

    @Test
    void aModelAnswerOutsideTheRulesIsDroppedForTheSiteEngine() {
        ScriptedWriter writer = new ScriptedWriter("See https://example.test for advice");

        DaliService.Written written =
                serviceWith(writer).written(Question.alone("what does limit order mean"), answer(Kind.ANSWER, LIMIT));

        assertThat(written.isModel()).isFalse();
    }

    @Test
    void aModelAnswerThatInventsANumberIsDroppedForTheSiteEngine() {
        ScriptedWriter writer = new ScriptedWriter("A limit order fills within 15 minutes.");

        DaliService.Written written =
                serviceWith(writer).written(Question.alone("what does limit order mean"), answer(Kind.ANSWER, LIMIT));

        assertThat(written.isModel()).isFalse();
    }
}
