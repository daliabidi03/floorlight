package tn.esprit.floorlight.support;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import tn.esprit.floorlight.challenges.domain.GameRoomScores;

/** Scores de la Salle des jeux des tests : market-engine ne tourne pas ; une panne se simule. */
public class ScriptedGameRoomScores implements GameRoomScores {

    private final List<PlayerScore> scores = new CopyOnWriteArrayList<>();
    private volatile boolean isUnavailable;

    @Override
    public List<PlayerScore> all() {
        if (isUnavailable) {
            throw new GameRoomScoresUnavailable("panne simulée", null);
        }
        return List.copyOf(scores);
    }

    public void answer(List<PlayerScore> scripted) {
        scores.clear();
        scores.addAll(scripted);
    }

    public void setUnavailable(boolean isUnavailable) {
        this.isUnavailable = isUnavailable;
    }

    public void reset() {
        scores.clear();
        isUnavailable = false;
    }
}
