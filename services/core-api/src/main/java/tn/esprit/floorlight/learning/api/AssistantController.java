package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.AssistantService;
import tn.esprit.floorlight.learning.application.AssistantService.AssistantReply;
import tn.esprit.floorlight.learning.domain.VocabularyAssistant.AssistantEntry;

/** L'assistant pédagogique (EXT-09) : des questions de vocabulaire, des réponses du glossaire. */
@RestController
@RequestMapping("/api/v1/academy/assistant")
@Tag(name = "Académie")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('academy:learn')")
public class AssistantController {

    private static final int MAX_QUESTION_LENGTH = 200;

    private final AssistantService assistant;

    public AssistantController(AssistantService assistant) {
        this.assistant = assistant;
    }

    public record AssistantStatusResponse(boolean isEnabled) {}

    public record AssistantQuestionRequest(
            @NotBlank @Size(max = MAX_QUESTION_LENGTH) String question) {}

    public record AssistantTermResponse(
            String code,
            String term,
            String definition,
            String example,
            @Schema(types = {"string", "null"}) String lessonSlug,
            @Schema(types = {"string", "null"}) String lessonTitle) {

        static AssistantTermResponse from(AssistantEntry entry, Map<String, String> titles) {
            return new AssistantTermResponse(
                    entry.code(),
                    entry.term(),
                    entry.definition(),
                    entry.example(),
                    entry.lessonSlug(),
                    entry.lessonSlug() == null ? null : titles.get(entry.lessonSlug()));
        }
    }

    public record AssistantAnswerResponse(
            @Schema(
                    types = {"object", "null"},
                    description = "Rien si le glossaire ne connaît pas ce mot")
            AssistantTermResponse answer,

            List<AssistantTermResponse> related) {}

    @GetMapping
    @Operation(operationId = "getAssistantStatus", summary = "L'assistant est-il activé sur cette plateforme ?")
    public AssistantStatusResponse getAssistantStatus() {
        return new AssistantStatusResponse(assistant.isEnabled());
    }

    @PostMapping("/questions")
    @Operation(
            operationId = "askAssistant",
            summary = "Poser une question de vocabulaire : la réponse vient du glossaire et des leçons")
    public AssistantAnswerResponse askAssistant(@Valid @RequestBody AssistantQuestionRequest request) {
        AssistantReply reply = assistant.answer(request.question());
        Map<String, String> titles = reply.lessonTitles();
        return reply.match()
                .map(match -> new AssistantAnswerResponse(
                        AssistantTermResponse.from(match.entry(), titles),
                        match.related().stream()
                                .map(entry -> AssistantTermResponse.from(entry, titles))
                                .toList()))
                .orElse(new AssistantAnswerResponse(null, List.of()));
    }
}
