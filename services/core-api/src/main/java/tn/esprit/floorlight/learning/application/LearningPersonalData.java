package tn.esprit.floorlight.learning.application;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.LessonReads;
import tn.esprit.floorlight.learning.domain.QuizAttempt;
import tn.esprit.floorlight.learning.domain.QuizAttempts;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** Section « académie » de l'export des données personnelles (SEC-05) : leçons lues et tentatives de quiz. */
@Component
class LearningPersonalData implements PersonalDataSection {

    private final LessonReads reads;
    private final QuizAttempts attempts;

    LearningPersonalData(LessonReads reads, QuizAttempts attempts) {
        this.reads = reads;
        this.attempts = attempts;
    }

    @Override
    public String name() {
        return "academie";
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportFor(UUID userId) {
        Map<String, Object> section = new LinkedHashMap<>();
        section.put(
                "lessonsRead",
                reads.findByUser(userId).entrySet().stream()
                        .map(read -> Map.of(
                                "lesson",
                                read.getKey(),
                                "readAt",
                                read.getValue().toString()))
                        .toList());
        section.put(
                "quizAttempts",
                attempts.findSubmittedByUser(userId).stream()
                        .map(LearningPersonalData::export)
                        .toList());
        return section;
    }

    private static Map<String, Object> export(QuizAttempt attempt) {
        Map<String, Object> exported = new LinkedHashMap<>();
        exported.put("kind", attempt.kind().name());
        exported.put("lesson", attempt.lessonSlug());
        exported.put(
                "course",
                attempt.courseLevel() == null ? null : attempt.courseLevel().name());
        exported.put("score", attempt.score());
        exported.put("questionCount", attempt.questions().size());
        exported.put("isPassed", attempt.isPassed());
        exported.put("answers", attempt.answers() == null ? List.of() : attempt.answers());
        exported.put("submittedAt", attempt.submittedAt().toString());
        return exported;
    }
}
