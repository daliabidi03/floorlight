package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.DaliService;
import tn.esprit.floorlight.learning.domain.DaliEngine;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;

/**
 * Dali, l'assistant du site (EXT-84, ADR-062) : une question, la réponse tirée de nos contenus,
 * toujours avec sa source. Ouvert à tout compte connecté ; il ne lit que ce que ses permissions
 * ouvrent (rien de l'administration pour un client).
 */
@RestController
@RequestMapping("/api/v1/dali")
@Tag(name = "Dali")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("isAuthenticated()")
public class DaliController {

    private static final int MAX_QUESTION_LENGTH = 300;
    static final String DISCLAIMER = "Dali explique le site ; il ne donne jamais de conseil en investissement.";
    static final String NO_ADVICE =
            "Je ne donne pas de conseil d'achat, de vente ou de placement : ce simulateur sert à apprendre. "
                    + "Je peux vous expliquer une mesure, une méthode ou un écran.";
    static final String UNKNOWN =
            "Je ne sais pas répondre à cette question avec les contenus du site. Essayez avec un mot du "
                    + "glossaire, le nom d'un écran ou d'une mesure.";

    private final DaliService dali;

    public DaliController(DaliService dali) {
        this.dali = dali;
    }

    public record DaliQuestionRequest(
            @NotBlank @Size(max = MAX_QUESTION_LENGTH) String question) {}

    public record DaliCitationResponse(
            @Schema(description = "L'identifiant du passage (« glossary:limit-order », « page:/trade »)")
            String id,

            @Schema(description = "PAGE, GLOSSARY, LESSON, FORMULA, DECISION ou DATASET")
            String kind,

            String title,

            @Schema(description = "Le passage cité, tel qu'il est écrit dans sa source")
            String text,

            @Schema(description = "L'adresse de la page dans l'application ; vide pour un document")
            String link,

            @Schema(description = "D'où vient le passage : une page, le glossaire, une leçon, un document")
            String source) {

        static DaliCitationResponse of(Passage passage) {
            return new DaliCitationResponse(
                    passage.id(), passage.kind(), passage.title(), passage.text(), passage.link(), passage.source());
        }
    }

    public record DaliAnswerResponse(
            @Schema(description = "ANSWER, UNKNOWN ou NO_ADVICE")
            String kind,

            @Schema(description = "Ce que dit Dali quand il ne cite pas de passage")
            String message,

            @Schema(
                    types = {"object", "null"},
                    description = "Le passage qui répond, et sa source")
            DaliCitationResponse answer,

            List<DaliCitationResponse> related,
            String disclaimer) {}

    @PostMapping("/questions")
    @Operation(
            operationId = "askDali",
            summary = "Poser une question à Dali : la réponse vient des contenus du site, avec sa source")
    public DaliAnswerResponse askDali(
            @Valid @RequestBody DaliQuestionRequest request, @AuthenticationPrincipal Jwt jwt) {
        List<String> permissions = jwt.getClaimAsStringList("permissions");
        DaliEngine.Answer answer =
                dali.answer(request.question(), permissions == null ? Set.of() : Set.copyOf(permissions));
        String message = switch (answer.kind()) {
            case ANSWER -> "";
            case UNKNOWN -> UNKNOWN;
            case NO_ADVICE -> NO_ADVICE;
        };
        return new DaliAnswerResponse(
                answer.kind().name(),
                message,
                answer.best() == null ? null : DaliCitationResponse.of(answer.best()),
                answer.related().stream().map(DaliCitationResponse::of).toList(),
                DISCLAIMER);
    }
}
