package tn.esprit.floorlight.admin.application;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers.GamePlayer;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers.GameRoomPlayersUnavailable;
import tn.esprit.floorlight.admin.domain.PlayerFollowUp;
import tn.esprit.floorlight.identity.AccountRoster;
import tn.esprit.floorlight.learning.LearningSummaries;
import tn.esprit.floorlight.learning.LearningSummaries.LessonActivity;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Le suivi des joueurs de l'administration (EXT-48) : chaque compte, ses leçons lues (module
 * Formation) et sa Salle des jeux (market-engine), sans aucune adresse e-mail.
 */
@Service
public class PlayerFollowUpService {

    private static final LessonActivity NO_LESSON = new LessonActivity(0, null);

    private final AccountRoster accounts;
    private final LearningSummaries learning;
    private final GameRoomPlayers players;

    public PlayerFollowUpService(AccountRoster accounts, LearningSummaries learning, GameRoomPlayers players) {
        this.accounts = accounts;
        this.learning = learning;
        this.players = players;
    }

    public List<PlayerFollowUp> followUp() {
        Map<UUID, GamePlayer> games =
                readPlayers().stream().collect(Collectors.toMap(GamePlayer::playerId, Function.identity()));
        Map<UUID, LessonActivity> lessons = learning.all();
        return accounts.all().stream()
                .map(account -> {
                    LessonActivity lesson = lessons.getOrDefault(account.id(), NO_LESSON);
                    GamePlayer game = games.getOrDefault(account.id(), GamePlayer.none(account.id()));
                    return new PlayerFollowUp(
                            account.id(),
                            account.displayName(),
                            account.accountType(),
                            account.roles(),
                            account.status(),
                            account.isDemo(),
                            lesson.lessonsRead(),
                            game,
                            PlayerFollowUp.latest(lesson.lastActivityAt(), game.lastActivityAt()));
                })
                .sorted(PlayerFollowUp.MOST_RECENT_FIRST)
                .toList();
    }

    private List<GamePlayer> readPlayers() {
        try {
            return players.all();
        } catch (GameRoomPlayersUnavailable failure) {
            throw new BusinessException(
                    Kind.UNAVAILABLE,
                    "GAME_ROOM_UNAVAILABLE",
                    "La Salle des jeux ne répond pas pour l'instant : le suivi des joueurs reviendra avec elle.");
        }
    }
}
