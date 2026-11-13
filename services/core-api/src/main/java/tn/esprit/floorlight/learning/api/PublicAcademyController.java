package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.AcademyContracts.CourseResponse;
import tn.esprit.floorlight.learning.api.AcademyContracts.CoursesResponse;
import tn.esprit.floorlight.learning.api.AcademyContracts.LessonResponse;
import tn.esprit.floorlight.learning.application.AcademyQueries;

/**
 * Aperçu public de l'Académie (ADR-029 D2) : les parcours, le titre, le résumé et la durée de leurs
 * leçons publiées, et une seule leçon complète, en exemple (EXT-97). Ni les autres leçons, ni les
 * quiz, ni la progression de qui que ce soit ; gardé 5 minutes en cache. Route publique par exception, sous {@code /api/v1/public/**}.
 */
@RestController
@Tag(name = "Public")
public class PublicAcademyController {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(5);

    private final AcademyQueries academy;

    public PublicAcademyController(AcademyQueries academy) {
        this.academy = academy;
    }

    @GetMapping("/api/v1/public/academy/sample-lesson")
    @Operation(
            operationId = "getPublicSampleLesson",
            summary = "La leçon d'exemple d'un visiteur : la première du premier parcours, en lecture (EXT-97)")
    public ResponseEntity<LessonResponse> getSampleLesson() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(CACHE_DURATION).cachePublic())
                .body(LessonResponse.of(academy.sampleLesson()));
    }

    @GetMapping("/api/v1/public/academy")
    @Operation(
            operationId = "getPublicAcademy",
            summary = "Aperçu de l'Académie pour un visiteur : parcours et plan de leurs leçons publiées")
    public ResponseEntity<CoursesResponse> getPublicAcademy() {
        CoursesResponse courses = new CoursesResponse(
                academy.courses().stream().map(CourseResponse::of).toList());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(CACHE_DURATION).cachePublic())
                .body(courses);
    }
}
