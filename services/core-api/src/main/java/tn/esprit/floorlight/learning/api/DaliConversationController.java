package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.DaliController.DaliAnswerResponse;
import tn.esprit.floorlight.learning.application.DaliHistory;
import tn.esprit.floorlight.learning.application.DaliHistory.Opened;
import tn.esprit.floorlight.learning.application.DaliHistory.Summary;
import tn.esprit.floorlight.learning.domain.DaliConversation;
import tools.jackson.databind.json.JsonMapper;

/**
 * Mes conversations avec Dali (EXT-116, ADR-082) : la liste, une conversation relue, renommée ou
 * supprimée. Chaque compte ne voit que les siennes : celle d'un autre est introuvable (404).
 */
@RestController
@RequestMapping("/api/v1/dali/conversations")
@Tag(name = "Dali")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("isAuthenticated()")
public class DaliConversationController {

    private final DaliHistory history;
    private final JsonMapper jsonMapper;

    public DaliConversationController(DaliHistory history, JsonMapper jsonMapper) {
        this.history = history;
        this.jsonMapper = jsonMapper;
    }

    public record DaliConversationSummaryResponse(
            UUID id,

            @Schema(description = "La première question, raccourcie, ou le nom donné par son titulaire")
            String title,

            Instant createdAt,

            @Schema(description = "Le dernier échange ou le dernier changement de nom")
            Instant updatedAt,

            long exchangeCount) {

        static DaliConversationSummaryResponse of(Summary summary) {
            return new DaliConversationSummaryResponse(
                    summary.id(), summary.title(), summary.createdAt(), summary.updatedAt(), summary.exchangeCount());
        }
    }

    public record DaliExchangeResponse(
            int position,
            String question,

            @Schema(description = "La réponse telle que Dali l'a rendue")
            DaliAnswerResponse answer,

            Instant askedAt) {}

    public record DaliConversationResponse(
            DaliConversationSummaryResponse conversation, List<DaliExchangeResponse> exchanges) {}

    public record RenameDaliConversationRequest(
            @NotBlank @Size(max = DaliConversation.MAX_TITLE_LENGTH)
            String title) {}

    @GetMapping
    @Operation(operationId = "listDaliConversations", summary = "Mes conversations avec Dali, la plus récente d'abord")
    public List<DaliConversationSummaryResponse> listDaliConversations(@AuthenticationPrincipal Jwt jwt) {
        return history.list(userOf(jwt)).stream()
                .map(DaliConversationSummaryResponse::of)
                .toList();
    }

    @GetMapping("/{conversationId}")
    @Operation(operationId = "getDaliConversation", summary = "Une de mes conversations avec Dali, échanges compris")
    public DaliConversationResponse getDaliConversation(
            @PathVariable UUID conversationId, @AuthenticationPrincipal Jwt jwt) {
        Opened opened = history.open(userOf(jwt), conversationId);
        return new DaliConversationResponse(
                DaliConversationSummaryResponse.of(opened.summary()),
                opened.exchanges().stream()
                        .map(exchange -> new DaliExchangeResponse(
                                exchange.position(),
                                exchange.question(),
                                jsonMapper.readValue(exchange.answer(), DaliAnswerResponse.class),
                                exchange.askedAt()))
                        .toList());
    }

    @PatchMapping("/{conversationId}")
    @Operation(operationId = "renameDaliConversation", summary = "Renommer une de mes conversations avec Dali")
    public DaliConversationSummaryResponse renameDaliConversation(
            @PathVariable UUID conversationId,
            @Valid @RequestBody RenameDaliConversationRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return DaliConversationSummaryResponse.of(history.rename(userOf(jwt), conversationId, request.title()));
    }

    @DeleteMapping("/{conversationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "deleteDaliConversation", summary = "Supprimer une de mes conversations avec Dali")
    public void deleteDaliConversation(@PathVariable UUID conversationId, @AuthenticationPrincipal Jwt jwt) {
        history.delete(userOf(jwt), conversationId);
    }

    private static UUID userOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
