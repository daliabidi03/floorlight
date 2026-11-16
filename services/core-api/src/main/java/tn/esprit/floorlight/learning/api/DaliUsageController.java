package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.DaliHistory;
import tn.esprit.floorlight.learning.application.DaliHistory.Usage;
import tn.esprit.floorlight.learning.domain.DaliWriter;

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
    private final DaliWriter writer;

    public DaliUsageController(DaliHistory history, DaliWriter writer) {
        this.history = history;
        this.writer = writer;
    }

    public record DaliModelResponse(
            String name,

            @Schema(
                    types = {"string", "null"},
                    description =
                            "Au bout de son quota, le modèle se repose jusqu'à cette heure ; nul s'il est disponible")
            Instant restingUntil) {}

    public record DaliUsageResponse(
            long conversationCount,
            long exchangeCount,
            long userCount,

            @Schema(description = "Faux sans modèle de rédaction : le moteur du site répond seul")
            boolean isModelEnabled,

            @Schema(description = "Chaque modèle, dans l'ordre où il est essayé, et son quota (EXT-127)")
            List<DaliModelResponse> models) {

        static DaliUsageResponse of(Usage usage, DaliWriter writer) {
            return new DaliUsageResponse(
                    usage.conversationCount(),
                    usage.exchangeCount(),
                    usage.userCount(),
                    writer.isEnabled(),
                    writer.modelStates().stream()
                            .map(state -> new DaliModelResponse(state.name(), state.restingUntil()))
                            .toList());
        }
    }

    @GetMapping
    @PreAuthorize("hasAuthority('statistics:read')")
    @Operation(
            operationId = "getDaliUsage",
            summary = "Conversations avec Dali, échanges et comptes qui l'utilisent : des nombres, jamais un contenu")
    public DaliUsageResponse getDaliUsage() {
        return DaliUsageResponse.of(history.usage(), writer);
    }
}
