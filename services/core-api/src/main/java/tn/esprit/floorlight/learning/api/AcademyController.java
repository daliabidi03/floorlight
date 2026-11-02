package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.AcademyContracts.CourseResponse;
import tn.esprit.floorlight.learning.api.AcademyContracts.CoursesResponse;
import tn.esprit.floorlight.learning.api.AcademyContracts.LessonResponse;
import tn.esprit.floorlight.learning.application.AcademyQueries;

/**
 * Académie (FOR-01, FOR-02, ADR-023) : les trois parcours et leurs leçons. Réservée aux comptes
 * qui ont la permission {@code academy:learn} (les quatre rôles).
 */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Académie")
@PreAuthorize("hasAuthority('academy:learn')")
public class AcademyController {

    private final AcademyQueries academy;

    public AcademyController(AcademyQueries academy) {
        this.academy = academy;
    }

    @GetMapping("/courses")
    @Operation(operationId = "listCourses", summary = "Les trois parcours et le plan de leurs leçons")
    public CoursesResponse listCourses() {
        return new CoursesResponse(
                academy.courses().stream().map(CourseResponse::of).toList());
    }

    @GetMapping("/lessons/{slug}")
    @Operation(operationId = "getLesson", summary = "Une leçon complète, avec ses voisines dans son parcours")
    public LessonResponse getLesson(@PathVariable String slug) {
        return LessonResponse.of(academy.lesson(slug));
    }
}
