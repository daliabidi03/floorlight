package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.DaliAssistant;
import tn.esprit.floorlight.learning.application.DaliAssistant.Previous;
import tn.esprit.floorlight.learning.application.DaliAssistant.Reply;
import tn.esprit.floorlight.learning.application.DaliHistory;
import tn.esprit.floorlight.learning.application.DaliService.Written;
import tn.esprit.floorlight.learning.application.DaliSuggestionsService;
import tn.esprit.floorlight.learning.domain.DaliEngine.Answer;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tools.jackson.databind.json.JsonMapper;

/**
 * Dali, l'assistant du site (EXT-84, EXT-103, ADR-062, ADR-074, ADR-078) : un message, avec la page
 * ouverte et la conversation ; la réponse courte d'abord, dans la langue du message, puis les
 * passages cités et leur source. Ouvert à tout compte connecté ; il ne lit que ce que ses permissions
 * ouvrent (rien de l'administration pour un client), et seulement les données de ce compte. Chaque
 * échange est gardé dans la conversation de son titulaire (EXT-116, ADR-082).
 */
@RestController
@RequestMapping("/api/v1/dali")
@Tag(name = "Dali")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("isAuthenticated()")
public class DaliController {

    private static final int MAX_QUESTION_LENGTH = 300;
    private static final int MAX_PAGE_LENGTH = 200;
    /** Les questions précédentes gardées pour comprendre une suite (« et le put ? »). */
    private static final int MAX_HISTORY = 6;

    private static final int MAX_SOURCE_LENGTH = 120;

    static final String DISCLAIMER = "Dali explique le site ; il ne donne jamais de conseil en investissement.";

    private static final String QUESTION_KIND = "QUESTION";

    private final DaliAssistant dali;
    private final DaliHistory history;
    private final DaliSuggestionsService suggestions;
    private final JsonMapper jsonMapper;

    public DaliController(
            DaliAssistant dali, DaliHistory history, DaliSuggestionsService suggestions, JsonMapper jsonMapper) {
        this.dali = dali;
        this.history = history;
        this.suggestions = suggestions;
        this.jsonMapper = jsonMapper;
    }

    public record DaliPreviousQuestion(
            @NotBlank @Size(max = MAX_QUESTION_LENGTH) String question,

            @Schema(
                    types = {"string", "null"},
                    description = "L'identifiant du passage qui avait répondu (« glossary:limit-order ») : "
                            + "le serveur en retrouve le titre, jamais le texte renvoyé par le navigateur")
            @Size(max = MAX_SOURCE_LENGTH)
            @Pattern(regexp = "^[A-Za-z0-9:/_.\\-]*$")
            String answerSource) {}

    public record DaliQuestionRequest(
            @NotBlank @Size(max = MAX_QUESTION_LENGTH) String question,

            @Schema(description = "L'adresse de la page ouverte (« /portfolios/… ») : « cette page », « ce graphique »")
            @Size(max = MAX_PAGE_LENGTH)
            @Pattern(regexp = "^(/[^\\s]*)?$")
            String page,

            @Schema(description = "Les questions précédentes de la conversation, la plus ancienne d'abord")
            @Size(max = MAX_HISTORY)
            List<@Valid DaliPreviousQuestion> history,

            @Schema(
                    types = {"string", "null"},
                    format = "uuid",
                    description = "La conversation à poursuivre (EXT-116) ; vide : une nouvelle conversation")
            UUID conversationId) {}

    public record DaliCitationResponse(
            @Schema(description = "L'identifiant du passage (« glossary:limit-order », « page:/trade »)")
            String id,

            @Schema(description = "PAGE, GUIDE, GLOSSARY, LESSON, FORMULA, DECISION, DATASET, METHOD ou DATA")
            String kind,

            String title,

            @Schema(description = "Le passage cité, tel qu'il est écrit dans sa source")
            String text,

            @Schema(description = "L'adresse de la page dans l'application ; vide pour un document")
            String link,

            @Schema(description = "D'où vient le passage : une page, le guide, le glossaire, une leçon, un document")
            String source) {

        static DaliCitationResponse of(Passage passage) {
            return new DaliCitationResponse(
                    passage.id(), passage.kind(), passage.title(), passage.text(), passage.link(), passage.source());
        }
    }

    public record DaliOptionResponse(
            String label,

            @Schema(description = "La question à poser si l'on choisit ce sens")
            String question) {}

    public record DaliActionResponse(String label, String link) {}

    public record DaliAnswerResponse(
            @Schema(
                    description =
                            "ANSWER, PERSONAL, CLARIFY, RESTRICTED, UNKNOWN, NO_ADVICE, REFUSED, GREETING ou GENERAL "
                                    + "(finance générale, sans source du site)")
            String kind,

            @Schema(description = "La langue de la question, et de la réponse : fr, en ou derja")
            String language,

            @Schema(description = "La réponse courte, à lire d'abord")
            String message,

            @Schema(
                    types = {"object", "null"},
                    description = "Le passage qui répond, et sa source")
            DaliCitationResponse answer,

            List<DaliCitationResponse> related,

            @Schema(description = "Les sens possibles d'une question ambiguë (CLARIFY)")
            List<DaliOptionResponse> options,

            @Schema(
                    types = {"object", "null"},
                    description = "Ouvrir l'écran dont parle la réponse")
            DaliActionResponse action,

            @Schema(description = "SEARCH (le moteur du site) ou MODEL (rédigé par le modèle, à partir des passages)")
            String engine,

            String disclaimer,

            @Schema(
                    types = {"string", "null"},
                    format = "uuid",
                    description = "La conversation où l'échange est gardé (EXT-116) ; vide dans une conversation relue")
            UUID conversationId) {

        DaliAnswerResponse inConversation(UUID id) {
            return new DaliAnswerResponse(
                    kind, language, message, answer, related, options, action, engine, disclaimer, id);
        }
    }

    public record DaliSuggestionsResponse(
            @Schema(description = "Trois questions qui ont leur réponse dans les contenus du site")
            List<String> questions) {}

    @GetMapping("/suggestions")
    @Operation(
            operationId = "getDaliSuggestions",
            summary = "Les trois questions que Dali propose sur une page (EXT-119)")
    public DaliSuggestionsResponse getDaliSuggestions(
            @RequestParam(defaultValue = "") @Size(max = MAX_PAGE_LENGTH) @Pattern(regexp = "^(/[^\\s]*)?$")
                    String page) {
        return new DaliSuggestionsResponse(suggestions.forPage(page));
    }

    @PostMapping("/questions")
    @Operation(
            operationId = "askDali",
            summary = "Poser une question à Dali : la réponse vient des contenus du site, avec sa source")
    public DaliAnswerResponse askDali(
            @Valid @RequestBody DaliQuestionRequest request, @AuthenticationPrincipal Jwt jwt) {
        List<String> permissions = jwt.getClaimAsStringList("permissions");
        List<Previous> previous = request.history() == null
                ? List.of()
                : request.history().stream()
                        .map(question -> new Previous(question.question(), question.answerSource()))
                        .toList();
        Reply reply = dali.ask(
                request.question(),
                request.page() == null ? "" : request.page(),
                previous,
                permissions == null ? Set.of() : Set.copyOf(permissions),
                UUID.fromString(jwt.getSubject()),
                roleOf(jwt));
        DaliAnswerResponse response = responseOf(reply.answer(), reply.written());
        // Gardée telle qu'elle est rendue, pour la réafficher à l'identique (EXT-116)
        UUID conversationId = history.record(
                UUID.fromString(jwt.getSubject()),
                request.conversationId(),
                request.question(),
                jsonMapper.writeValueAsString(response));
        return response.inConversation(conversationId);
    }

    /** Les rôles du jeton, en mots (« trader ») : le modèle adapte la formulation, rien de plus. */
    private static final Map<String, String> ROLE_WORDS = Map.of(
            "ADMIN", "administrateur",
            "INSTRUCTOR", "formateur",
            "ANALYST", "analyste",
            "TRADER", "trader");

    private static String roleOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return roles == null
                ? ""
                : roles.stream()
                        .map(role -> ROLE_WORDS.getOrDefault(role, ""))
                        .filter(word -> !word.isEmpty())
                        .collect(java.util.stream.Collectors.joining(", "));
    }

    private static DaliAnswerResponse responseOf(Answer answer, Written written) {
        Passage best = answer.best();
        // Un écran réservé : son titre seulement, jamais son contenu
        Passage subject = answer.kind() == Kind.RESTRICTED ? answer.options().getFirst() : best;
        String message = written.isModel()
                ? written.text()
                : DaliReplies.shortMessage(answer.kind(), answer.language(), subject);
        List<DaliOptionResponse> options = answer.kind() != Kind.CLARIFY
                ? List.of()
                : answer.options().stream()
                        // Un sens écrit par le modèle est déjà une question ; un titre du moteur, non
                        .map(option -> new DaliOptionResponse(
                                option.title(),
                                QUESTION_KIND.equals(option.kind())
                                        ? option.title()
                                        : DaliReplies.askAbout(answer.language(), option.title())))
                        .toList();
        DaliActionResponse action = best == null || best.link().isEmpty() || answer.kind() == Kind.CLARIFY
                ? null
                : new DaliActionResponse(DaliReplies.openLabel(answer.language()), best.link());
        return new DaliAnswerResponse(
                answer.kind().name(),
                answer.language().code(),
                message,
                best == null ? null : DaliCitationResponse.of(best),
                answer.related().stream().map(DaliCitationResponse::of).toList(),
                options,
                action,
                written.isModel() ? "MODEL" : "SEARCH",
                DISCLAIMER,
                null);
    }
}
