package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.VocabularyAssistant.AssistantEntry;

/** L'assistant ne répond qu'avec le glossaire, et il dit quand il ne sait pas (EXT-09, F-EXT-12). */
class GlossaryAssistantTest {

    private static final AssistantEntry STOP = new AssistantEntry("stop-loss", "Stop-loss", "Vend seul.", "à 95", "l1");
    private static final AssistantEntry SHARPE =
            new AssistantEntry("sharpe-ratio", "Ratio de Sharpe", "Rendement par risque.", "1,2", null);
    private static final AssistantEntry OBLIGATION =
            new AssistantEntry("bond", "Obligation", "Un prêt.", "à 5 %", "l2");
    private static final AssistantEntry ZERO =
            new AssistantEntry("zero-coupon", "Obligation zéro-coupon", "Sans coupon.", "à 90", null);
    private static final List<AssistantEntry> ENTRIES = List.of(STOP, SHARPE, OBLIGATION, ZERO);

    private final GlossaryAssistant assistant = new GlossaryAssistant();

    @Test
    void aPlainQuestionFindsItsTerm() {
        assertThat(assistant.answer("C'est quoi un stop-loss ?", ENTRIES))
                .hasValueSatisfying(match -> assertThat(match.entry()).isEqualTo(STOP));
    }

    @Test
    void capitalsAccentsAndPluralsDoNotMatter() {
        assertThat(assistant.answer("Que sont les OBLIGATIONS ?", ENTRIES))
                .hasValueSatisfying(match -> assertThat(match.entry()).isEqualTo(OBLIGATION));
        assertThat(assistant.answer("obligation zero coupon", ENTRIES))
                .hasValueSatisfying(match -> assertThat(match.entry()).isEqualTo(ZERO));
    }

    @Test
    void theCloseTermsAreOffered() {
        assertThat(assistant.answer("Qu'est-ce qu'une obligation ?", ENTRIES)).hasValueSatisfying(match -> {
            assertThat(match.entry()).isEqualTo(OBLIGATION);
            assertThat(match.related()).containsExactly(ZERO);
        });
    }

    @Test
    void aWordOutsideTheGlossaryGetsNoInventedAnswer() {
        assertThat(assistant.answer("Quelle est la capitale de la France ?", ENTRIES))
                .isEmpty();
    }

    @Test
    void aQuestionWithoutAnyRealWordGetsNoAnswer() {
        assertThat(assistant.answer("c'est quoi ?", ENTRIES)).isEmpty();
    }

    @Test
    void oneWordOfATermIsEnoughWhenItIsAllThatIsAsked() {
        assertThat(assistant.answer("Que veut dire Sharpe ?", ENTRIES))
                .hasValueSatisfying(match -> assertThat(match.entry()).isEqualTo(SHARPE));
    }

    @Test
    void halfOfTheQuestionAndHalfOfTheTermIsNotEnough() {
        assertThat(assistant.answer("le ratio d'endettement", List.of(SHARPE))).isEmpty();
    }
}
