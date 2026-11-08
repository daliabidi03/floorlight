package tn.esprit.floorlight.challenges.domain;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.PlayerScore;

/**
 * Le classement de la Salle des jeux (F-GAM-04) : score cumulé décroissant, puis nombre de niveaux
 * réussis ; deux joueurs à égalité sur les deux partagent le même rang (1, 2, 2, 4).
 */
public final class GameRoomRanking {

    public record RankedScore(int rank, PlayerScore player) {}

    private static final Comparator<PlayerScore> ORDER = Comparator.comparingInt(PlayerScore::score)
            .thenComparingInt(PlayerScore::passedLevels)
            .reversed();

    private GameRoomRanking() {}

    public static List<RankedScore> rank(List<PlayerScore> players) {
        List<PlayerScore> sorted = players.stream().sorted(ORDER).toList();
        List<RankedScore> ranked = new ArrayList<>();
        for (int index = 0; index < sorted.size(); index++) {
            PlayerScore player = sorted.get(index);
            boolean isTiedWithPrevious = index > 0 && ORDER.compare(sorted.get(index - 1), player) == 0;
            int rank = isTiedWithPrevious ? ranked.get(index - 1).rank() : index + 1;
            ranked.add(new RankedScore(rank, player));
        }
        return ranked;
    }
}
