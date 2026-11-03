package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.challenges.api.ChallengeContracts.ChallengesResponse;
import tn.esprit.floorlight.challenges.application.ChallengeService;

/** Mes défis et mes badges (FOR-06, ADR-026 D5-D6), vérifiés sur l'historique de mon compte. */
@RestController
@RequestMapping("/api/v1/me/challenges")
@Tag(name = "Arène")
public class ChallengeController {

    private final ChallengeService challenges;

    public ChallengeController(ChallengeService challenges) {
        this.challenges = challenges;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('arena:compete')")
    @Operation(
            operationId = "listMyChallenges",
            summary = "Mes défis : progression, réussite datée, badge ; vérifiés à chaque lecture")
    public ChallengesResponse list(@AuthenticationPrincipal Jwt jwt) {
        return ChallengesResponse.of(challenges.challengesOf(UUID.fromString(jwt.getSubject())));
    }
}
