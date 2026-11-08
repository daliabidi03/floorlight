package tn.esprit.floorlight.challenges.application;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.challenges.domain.GameRoomRanking;
import tn.esprit.floorlight.challenges.domain.GameRoomRanking.RankedScore;
import tn.esprit.floorlight.challenges.domain.GameRoomScores;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.GameRoomScoresUnavailable;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.PlayerScore;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Le classement de la Salle des jeux dans l'Arène (EXT-40) : les scores viennent de market-engine,
 * les pseudonymes du module Identité ; jamais d'adresse e-mail.
 */
@Service
public class GameRoomLeaderboardService {

    /** Les premiers affichés ; la ligne du joueur qui regarde s'y ajoute s'il est plus loin. */
    static final int TOP_SIZE = 50;

    private static final String UNKNOWN_NAME = "Participant";

    private final GameRoomScores scores;
    private final UserDirectory users;
    private final Clock clock;

    public GameRoomLeaderboardService(GameRoomScores scores, UserDirectory users, Clock clock) {
        this.scores = scores;
        this.users = users;
        this.clock = clock;
    }

    public GameRoomLeaderboardView leaderboard(ArenaUser viewer) {
        List<RankedScore> ranked = GameRoomRanking.rank(readScores());
        Map<UUID, String> names = users.displayNames(
                ranked.stream().map(line -> line.player().userId()).toList());
        List<GameRoomStandingView> standings =
                ranked.stream().map(line -> standingOf(line, names, viewer)).toList();
        Optional<GameRoomStandingView> me =
                standings.stream().filter(GameRoomStandingView::isMe).findFirst();
        return new GameRoomLeaderboardView(
                clock.instant(),
                standings.size(),
                standings.stream().limit(TOP_SIZE).toList(),
                me);
    }

    private List<PlayerScore> readScores() {
        try {
            return scores.all();
        } catch (GameRoomScoresUnavailable failure) {
            throw new BusinessException(
                    Kind.UNAVAILABLE,
                    "GAME_ROOM_UNAVAILABLE",
                    "Le classement de la Salle des jeux ne répond pas ; réessayez dans un instant.");
        }
    }

    private static GameRoomStandingView standingOf(RankedScore line, Map<UUID, String> names, ArenaUser viewer) {
        PlayerScore player = line.player();
        return new GameRoomStandingView(
                line.rank(),
                player.userId(),
                names.getOrDefault(player.userId(), UNKNOWN_NAME),
                player.userId().equals(viewer.id()),
                player.score(),
                player.passedLevels());
    }
}
