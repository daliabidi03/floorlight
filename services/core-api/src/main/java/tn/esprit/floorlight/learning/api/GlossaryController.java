package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Duration;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.GlossaryQueries;
import tn.esprit.floorlight.learning.domain.GlossaryCategory;
import tn.esprit.floorlight.learning.domain.GlossaryTerm;

/**
 * Glossaire central (EXT-08, CTX-02) : la définition et l'exemple chiffré de chaque terme financier
 * affiché. Public : les pages ouvertes sans compte ont aussi leurs bulles « C'est quoi ? ».
 */
@RestController
@RequestMapping("/api/v1/glossary")
@Tag(name = "Glossaire")
public class GlossaryController {

    /** Le glossaire change rarement : le navigateur peut le garder 5 minutes. */
    private static final Duration BROWSER_CACHE = Duration.ofMinutes(5);

    private final GlossaryQueries glossary;

    public GlossaryController(GlossaryQueries glossary) {
        this.glossary = glossary;
    }

    /**
     * {@code lessonSlug} : la leçon de l'Académie qui explique le terme, ou {@code null}. {@code method},
     * {@code data}, {@code source}, {@code standard} : comment on obtient la valeur, sur quelles données,
     * d'où elles viennent, selon quelle norme (EXT-73) ; {@code null} pour un mot du vocabulaire.
     */
    public record GlossaryTermResponse(
            String code,
            String term,
            String definition,
            String example,
            GlossaryCategory category,
            @Schema(types = {"string", "null"}) String lessonSlug,

            @Schema(
                    types = {"string", "null"},
                    description = "Comment on obtient la valeur")
            String method,

            @Schema(
                    types = {"string", "null"},
                    description = "Sur quelles données")
            String data,

            @Schema(
                    types = {"string", "null"},
                    description = "D'où viennent les données")
            String source,

            @Schema(
                    types = {"string", "null"},
                    description = "Selon quelle norme ou référence")
            String standard) {

        static GlossaryTermResponse of(GlossaryQueries.Entry entry) {
            GlossaryTerm term = entry.term();
            return new GlossaryTermResponse(
                    term.code(),
                    term.term(),
                    term.definition(),
                    term.example(),
                    term.category(),
                    entry.lessonSlug(),
                    term.method(),
                    term.dataUsed(),
                    term.source(),
                    term.standard());
        }
    }

    public record GlossaryResponse(List<GlossaryTermResponse> terms) {}

    @GetMapping
    @Operation(operationId = "getGlossary", summary = "Glossaire : définition et exemple chiffré de chaque terme")
    public ResponseEntity<GlossaryResponse> getGlossary() {
        List<GlossaryTermResponse> terms =
                glossary.allTerms().stream().map(GlossaryTermResponse::of).toList();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(BROWSER_CACHE).cachePublic())
                .body(new GlossaryResponse(terms));
    }
}
