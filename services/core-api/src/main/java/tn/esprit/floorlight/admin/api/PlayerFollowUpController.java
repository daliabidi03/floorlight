package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.admin.api.PlayerFollowUpContracts.PlayerFollowUpResponse;
import tn.esprit.floorlight.admin.application.PlayerFollowUpService;

/**
 * Le suivi des joueurs (EXT-48), réservé à {@code game_room:manage} : la recherche, les filtres et
 * l'export se font à l'écran sur cette liste.
 */
@RestController
@RequestMapping("/api/v1/admin/game-room")
@Tag(name = "Administration")
public class PlayerFollowUpController {

    private final PlayerFollowUpService followUp;

    public PlayerFollowUpController(PlayerFollowUpService followUp) {
        this.followUp = followUp;
    }

    @GetMapping("/players")
    @PreAuthorize("hasAuthority('game_room:manage')")
    @Operation(
            operationId = "listGamePlayers",
            summary = "Chaque joueur : leçons lues, niveaux joués, tentatives, score, niveau atteint, temps passé")
    public List<PlayerFollowUpResponse> players() {
        return followUp.followUp().stream().map(PlayerFollowUpResponse::of).toList();
    }
}
