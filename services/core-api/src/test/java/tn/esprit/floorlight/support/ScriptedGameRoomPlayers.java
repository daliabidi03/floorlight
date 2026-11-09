package tn.esprit.floorlight.support;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers;

/** Joueurs de la Salle des jeux des tests : market-engine ne tourne pas ; une panne se simule. */
public class ScriptedGameRoomPlayers implements GameRoomPlayers {

    private final List<GamePlayer> players = new CopyOnWriteArrayList<>();
    private volatile boolean isUnavailable;

    @Override
    public List<GamePlayer> all() {
        if (isUnavailable) {
            throw new GameRoomPlayersUnavailable("panne simulée", null);
        }
        return List.copyOf(players);
    }

    public void answer(List<GamePlayer> scripted) {
        players.clear();
        players.addAll(scripted);
    }

    public void setUnavailable(boolean isUnavailable) {
        this.isUnavailable = isUnavailable;
    }

    public void reset() {
        players.clear();
        isUnavailable = false;
    }
}
