package tn.esprit.floorlight.challenges.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.challenges.domain.GameRoomRanking.RankedScore;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.PlayerScore;

/** F-GAM-04 : score décroissant, puis niveaux réussis ; les égalités partagent leur rang. */
class GameRoomRankingTest {

    private static final PlayerScore AMINE = new PlayerScore(UUID.randomUUID(), 1500, 3);
    private static final PlayerScore BEA = new PlayerScore(UUID.randomUUID(), 900, 2);
    private static final PlayerScore CHAMS = new PlayerScore(UUID.randomUUID(), 900, 2);
    private static final PlayerScore DORA = new PlayerScore(UUID.randomUUID(), 900, 4);
    private static final PlayerScore ELYES = new PlayerScore(UUID.randomUUID(), 120, 1);

    @Test
    void theHighestScoreComesFirstAndMoreLevelsBreakATie() {
        List<RankedScore> ranked = GameRoomRanking.rank(List.of(ELYES, BEA, AMINE, DORA));

        assertThat(ranked).extracting(RankedScore::player).containsExactly(AMINE, DORA, BEA, ELYES);
        assertThat(ranked).extracting(RankedScore::rank).containsExactly(1, 2, 3, 4);
    }

    @Test
    void playersTiedOnBothShareTheirRankAndTheNextRankIsSkipped() {
        List<RankedScore> ranked = GameRoomRanking.rank(List.of(AMINE, BEA, CHAMS, ELYES));

        // 1, 2, 2, 4 : le classement « olympique »
        assertThat(ranked).extracting(RankedScore::rank).containsExactly(1, 2, 2, 4);
    }

    @Test
    void anEmptyRoomHasAnEmptyRanking() {
        assertThat(GameRoomRanking.rank(List.of())).isEmpty();
    }
}
