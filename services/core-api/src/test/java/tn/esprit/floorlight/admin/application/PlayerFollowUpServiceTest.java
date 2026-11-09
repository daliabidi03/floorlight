package tn.esprit.floorlight.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers.GamePlayer;
import tn.esprit.floorlight.admin.domain.PlayerFollowUp;
import tn.esprit.floorlight.identity.AccountRoster.RosterAccount;
import tn.esprit.floorlight.learning.LearningSummaries.LessonActivity;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.support.ScriptedGameRoomPlayers;

class PlayerFollowUpServiceTest {

    private static final UUID ALICE = UUID.randomUUID();
    private static final UUID BOB = UUID.randomUUID();
    private static final UUID CAROLE = UUID.randomUUID();
    private static final Instant MONDAY = Instant.parse("2026-11-09T09:00:00Z");
    private static final Instant TUESDAY = Instant.parse("2026-11-10T09:00:00Z");

    private final ScriptedGameRoomPlayers players = new ScriptedGameRoomPlayers();

    private PlayerFollowUpService service() {
        return new PlayerFollowUpService(
                () -> List.of(
                        new RosterAccount(ALICE, "Alice", "CLIENT", List.of("TRADER"), "ACTIVE", false, MONDAY),
                        new RosterAccount(BOB, "bob", "CLIENT", List.of("TRADER"), "ACTIVE", false, null),
                        new RosterAccount(CAROLE, "Carole", "COLLABORATOR", List.of("ANALYST"), "ACTIVE", false, null)),
                () -> Map.of(ALICE, new LessonActivity(4, MONDAY), CAROLE, new LessonActivity(1, MONDAY)),
                players);
    }

    @Test
    void eachAccountGetsItsLessonsAndItsGameRoomWithTheLatestActivity() {
        players.answer(List.of(new GamePlayer(ALICE, 2, 3, 1, 155, "marche-tranquille", 1, 900, TUESDAY, null)));

        List<PlayerFollowUp> rows = service().followUp();

        // Alice a joué mardi : elle passe devant Carole, qui n'a lu que lundi ; Bob n'a rien fait
        assertThat(rows).extracting(PlayerFollowUp::displayName).containsExactly("Alice", "Carole", "bob");
        PlayerFollowUp alice = rows.getFirst();
        assertThat(alice.lessonsRead()).isEqualTo(4);
        assertThat(alice.game().totalScore()).isEqualTo(155);
        assertThat(alice.game().highestPassedLevel()).isEqualTo("marche-tranquille");
        assertThat(alice.lastActivityAt()).isEqualTo(TUESDAY);
        PlayerFollowUp bob = rows.getLast();
        assertThat(bob.game().attempts()).isZero();
        assertThat(bob.lastActivityAt()).isNull();
    }

    @Test
    void aSilentGameRoomIsSaidPlainly() {
        players.setUnavailable(true);

        assertThatThrownBy(() -> service().followUp())
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Salle des jeux ne répond pas");
    }

    @Test
    void theLatestOfTwoDatesToleratesAMissingOne() {
        assertThat(PlayerFollowUp.latest(null, MONDAY)).isEqualTo(MONDAY);
        assertThat(PlayerFollowUp.latest(TUESDAY, null)).isEqualTo(TUESDAY);
        assertThat(PlayerFollowUp.latest(MONDAY, TUESDAY)).isEqualTo(TUESDAY);
        assertThat(PlayerFollowUp.latest(null, null)).isNull();
    }
}
