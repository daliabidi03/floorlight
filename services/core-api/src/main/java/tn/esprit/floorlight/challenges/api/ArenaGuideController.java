package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.challenges.api.ArenaGuideContracts.AnswerResponse;
import tn.esprit.floorlight.challenges.api.ArenaGuideContracts.ArenaGuideResponse;
import tn.esprit.floorlight.challenges.api.ArenaGuideContracts.ChoiceResponse;
import tn.esprit.floorlight.challenges.api.ArenaGuideContracts.StepResponse;
import tn.esprit.floorlight.challenges.api.ArenaGuideContracts.TabResponse;
import tn.esprit.floorlight.challenges.application.ArenaGuide;

/**
 * Le guide de l'Arène (EXT-83) : ce que c'est, comment ça marche, ce qu'on y trouve, pourquoi
 * chaque choix, et ce qu'on fait dans chaque onglet. Ouvert à qui voit l'Arène : qui concourt
 * ({@code arena:compete}) et le formateur qui gère les concours ({@code competition:manage}, EXT-123).
 */
@RestController
@RequestMapping("/api/v1/arena/guide")
@Tag(name = "Arène")
public class ArenaGuideController {

    @GetMapping
    @PreAuthorize("hasAnyAuthority('arena:compete', 'competition:manage')")
    @Operation(
            operationId = "getArenaGuide",
            summary = "Le guide de l'Arène : ce que c'est, comment ça marche, pourquoi chaque choix")
    public ArenaGuideResponse read() {
        ArenaGuide.Content content = ArenaGuide.content();
        return new ArenaGuideResponse(
                content.answers().stream()
                        .map(item -> new AnswerResponse(item.question(), item.answer()))
                        .toList(),
                content.tabs().stream()
                        .map(tab -> new TabResponse(
                                tab.code(),
                                tab.title(),
                                tab.purpose(),
                                tab.steps().stream()
                                        .map(step -> new StepResponse(step.title(), step.text()))
                                        .toList()))
                        .toList(),
                content.choices().stream()
                        .map(item -> new ChoiceResponse(item.choice(), item.why()))
                        .toList());
    }
}
