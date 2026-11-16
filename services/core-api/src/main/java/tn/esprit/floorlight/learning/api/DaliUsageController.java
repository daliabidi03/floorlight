package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.DaliHistory;
import tn.esprit.floorlight.learning.application.DaliHistory.Usage;

/**
 * L'usage de Dali vu par l'administration (EXT-116) : des compteurs seulement. Aucune route ne
 * donne à un administrateur le titre ni le contenu d'une conversation d'un autre compte.
 */
@RestController
@RequestMapping("/api/v1/admin/statistics/dali")
@Tag(name = "Administration — statistiques")
@SecurityRequirement(name = "bearerAuth")
public class DaliUsageController {

    private final DaliHistory history;

    public DaliUsageController(DaliHistory history) {
        this.history = history;
    }

    public record DaliUsageResponse(long conversationCount, long exchangeCount, long userCount) {

        static DaliUsageResponse of(Usage usage) {
            return new DaliUsageResponse(usage.conversationCount(), usage.exchangeCount(), usage.userCount());
        }
    }

    @GetMapping
    @PreAuthorize("hasAuthority('statistics:read')")
    @Operation(
            operationId = "getDaliUsage",
            summary = "Conversations avec Dali, échanges et comptes qui l'utilisent : des nombres, jamais un contenu")
    public DaliUsageResponse getDaliUsage() {
        return DaliUsageResponse.of(history.usage());
    }
}
