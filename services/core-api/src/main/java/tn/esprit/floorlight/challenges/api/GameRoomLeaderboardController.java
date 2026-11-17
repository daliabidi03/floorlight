package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.challenges.api.GameRoomContracts.GameRoomLeaderboardResponse;
import tn.esprit.floorlight.challenges.application.ArenaUser;
import tn.esprit.floorlight.challenges.application.GameRoomLeaderboardService;

/**
 * Le classement de la Salle des jeux dans l'Arène (EXT-40, ADR-047) : ouvert aux joueurs
 * (`game_room:play`), au formateur qui suit ses apprenants sans jouer (`competition:manage`) et à
 * l'administration (`game_room:manage`), EXT-123.
 */
@RestController
@RequestMapping("/api/v1/arena/game-room")
@Tag(name = "Arène")
public class GameRoomLeaderboardController {

    private final GameRoomLeaderboardService leaderboard;

    public GameRoomLeaderboardController(GameRoomLeaderboardService leaderboard) {
        this.leaderboard = leaderboard;
    }

    @GetMapping("/leaderboard")
    @PreAuthorize("hasAnyAuthority('game_room:play', 'competition:manage', 'game_room:manage')")
    @Operation(
            operationId = "getGameRoomLeaderboard",
            summary = "Le classement de la Salle des jeux : score cumulé, puis niveaux réussis")
    public GameRoomLeaderboardResponse read(@AuthenticationPrincipal Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        ArenaUser viewer =
                new ArenaUser(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
        return GameRoomLeaderboardResponse.of(leaderboard.leaderboard(viewer));
    }
}
