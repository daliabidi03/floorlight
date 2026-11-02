package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import tn.esprit.floorlight.learning.application.AcademyQueries.LessonView;
import tn.esprit.floorlight.learning.domain.BlockKind;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.CourseOutline;
import tn.esprit.floorlight.learning.domain.DiagramType;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.LessonBlock;
import tn.esprit.floorlight.learning.domain.LessonDiagram;
import tn.esprit.floorlight.learning.domain.LessonOutline;
import tn.esprit.floorlight.learning.domain.LessonSection;

/** Contrats de l'Académie (FOR-01, FOR-02) : les parcours et une leçon complète. */
final class AcademyContracts {

    private static final String ASSET_CLASSES_OR_NULL = "Classe d'actifs d'une fiche (FOR-02), sinon null";

    private AcademyContracts() {}

    record LessonOutlineResponse(
            String slug,
            String title,
            String summary,
            int durationMinutes,

            @Schema(
                    types = {"string", "null"},
                    allowableValues = {"EQUITY", "BOND", "COMMODITY", "FOREX"},
                    description = ASSET_CLASSES_OR_NULL)
            LessonAssetClass assetClass) {

        static LessonOutlineResponse of(LessonOutline outline) {
            return new LessonOutlineResponse(
                    outline.slug(),
                    outline.title(),
                    outline.summary(),
                    outline.durationMinutes(),
                    outline.assetClass());
        }
    }

    record CourseResponse(CourseLevel level, String title, String summary, List<LessonOutlineResponse> lessons) {

        static CourseResponse of(CourseOutline course) {
            return new CourseResponse(
                    course.level(),
                    course.title(),
                    course.summary(),
                    course.lessons().stream().map(LessonOutlineResponse::of).toList());
        }
    }

    record CoursesResponse(List<CourseResponse> courses) {}

    /** Un bloc : {@code text} pour un paragraphe, un « À retenir » ou le titre d'un exemple ; {@code items} pour une liste ou les étapes d'un exemple. */
    record LessonBlockResponse(
            BlockKind kind,
            @Schema(types = {"string", "null"}) String text,
            List<String> items) {

        static LessonBlockResponse of(LessonBlock block) {
            return new LessonBlockResponse(block.kind(), block.text(), block.items());
        }
    }

    record LessonSectionResponse(String heading, List<LessonBlockResponse> blocks) {

        static LessonSectionResponse of(LessonSection section) {
            return new LessonSectionResponse(
                    section.heading(),
                    section.blocks().stream().map(LessonBlockResponse::of).toList());
        }
    }

    record LessonDiagramResponse(
            DiagramType type,

            @Schema(
                    types = {"string", "null"},
                    description = "Call ou put, sens d'un ordre, paire de devises…")
            String variant,

            @Schema(
                    types = {"string", "null"},
                    example = "TND")
            String currency,

            String caption,

            @Schema(description = "Valeurs de départ des curseurs, par nom")
            Map<String, BigDecimal> parameters,

            @Schema(description = "Série de cours d'illustration, synthétique ; vide le plus souvent")
            List<BigDecimal> series) {

        static LessonDiagramResponse of(LessonDiagram diagram) {
            return new LessonDiagramResponse(
                    diagram.type(),
                    diagram.variant(),
                    diagram.currency(),
                    diagram.caption(),
                    diagram.parameters(),
                    diagram.series());
        }
    }

    record SimulatorLinkResponse(
            String label,
            @Schema(example = "/trade?symbol=KO") String path) {}

    record LessonResponse(
            String slug,
            CourseLevel level,
            String courseTitle,

            @Schema(description = "Rang dans le parcours, à partir de 1")
            int position,

            int lessonCount,
            String title,
            String summary,
            int durationMinutes,

            @Schema(
                    types = {"string", "null"},
                    allowableValues = {"EQUITY", "BOND", "COMMODITY", "FOREX"},
                    description = ASSET_CLASSES_OR_NULL)
            LessonAssetClass assetClass,

            List<String> skills,

            @Schema(description = "Mots du glossaire central qu'explique la leçon (EXT-08)")
            List<String> glossaryCodes,

            List<LessonSectionResponse> sections,
            LessonDiagramResponse diagram,
            SimulatorLinkResponse simulatorLink,
            @Schema(types = {"object", "null"}) LessonOutlineResponse previous,
            @Schema(types = {"object", "null"}) LessonOutlineResponse next) {

        static LessonResponse of(LessonView view) {
            Lesson lesson = view.placed().lesson();
            return new LessonResponse(
                    lesson.slug(),
                    view.placed().level(),
                    view.course().title(),
                    view.placed().position(),
                    view.course().lessons().size(),
                    lesson.title(),
                    lesson.summary(),
                    lesson.durationMinutes(),
                    lesson.assetClass(),
                    lesson.skills(),
                    lesson.glossaryCodes(),
                    lesson.sections().stream().map(LessonSectionResponse::of).toList(),
                    LessonDiagramResponse.of(lesson.diagram()),
                    new SimulatorLinkResponse(
                            lesson.simulatorLink().label(),
                            lesson.simulatorLink().path()),
                    view.previous() == null ? null : LessonOutlineResponse.of(view.previous()),
                    view.next() == null ? null : LessonOutlineResponse.of(view.next()));
        }
    }
}
