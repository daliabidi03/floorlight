package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Un devoir (EXT-244, ADR-112) : les quiz d'une à dix leçons, à passer avant une date. Il se corrige
 * seul, avec les quiz que l'Académie corrige déjà.
 */
public record Homework(
        UUID id,
        String title,
        String instructions,
        List<String> lessonSlugs,
        Instant dueAt,
        UUID createdBy,
        Instant createdAt) {

    public static final int MAX_TITLE_LENGTH = 90;
    public static final int MAX_INSTRUCTIONS_LENGTH = 500;
    public static final int MAX_LESSONS = 10;

    public Homework {
        title = title == null ? "" : title.strip();
        instructions = instructions == null ? "" : instructions.strip();
        lessonSlugs = lessonSlugs == null
                ? List.of()
                : lessonSlugs.stream().distinct().toList();
        dueAt = dueAt == null ? null : dueAt.truncatedTo(ChronoUnit.SECONDS);
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH || instructions.length() > MAX_INSTRUCTIONS_LENGTH) {
            throw invalid("HOMEWORK_TEXT_INVALID", "Le titre compte de 1 à 90 caractères, la consigne 500 au plus.");
        }
        if (lessonSlugs.isEmpty() || lessonSlugs.size() > MAX_LESSONS) {
            throw invalid("HOMEWORK_LESSONS_INVALID", "Un devoir porte sur une à dix leçons.");
        }
        if (dueAt == null || !dueAt.isAfter(createdAt)) {
            throw invalid("HOMEWORK_DUE_DATE_INVALID", "La date de rendu est dans le futur.");
        }
    }

    private static BusinessException invalid(String code, String detail) {
        return new BusinessException(Kind.INVALID_REQUEST, code, detail);
    }
}
