package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Le titre d'une conversation avec Dali (EXT-116) : une ligne, 80 signes au plus. */
class DaliConversationTest {

    private static final Instant NOW = Instant.parse("2026-11-14T21:00:00Z");

    @Test
    void theFirstQuestionBecomesAOneLineTitle() {
        assertThat(DaliConversation.titleOf("  C'est quoi\n un   stop-loss ?  "))
                .isEqualTo("C'est quoi un stop-loss ?");
    }

    @Test
    void aLongQuestionIsCutAtEightySignsWithAnEllipsis() {
        String question = "a".repeat(100);

        String title = DaliConversation.titleOf(question);

        // 79 « a » puis « … » : 80 signes, calculé à la main
        assertThat(title).hasSize(80).endsWith("…").startsWith("a".repeat(79));
    }

    @Test
    void renamingKeepsTheCreationDateAndRefusesAnEmptyTitle() {
        DaliConversation conversation = DaliConversation.start(UUID.randomUUID(), "Bonjour", NOW);
        Instant later = NOW.plusSeconds(60);

        conversation.rename(" Mes ordres ", later);

        assertThat(conversation.title()).isEqualTo("Mes ordres");
        assertThat(conversation.createdAt()).isEqualTo(NOW);
        assertThat(conversation.updatedAt()).isEqualTo(later);
        assertThatThrownBy(() -> conversation.rename("   ", later)).isInstanceOf(IllegalArgumentException.class);
    }
}
