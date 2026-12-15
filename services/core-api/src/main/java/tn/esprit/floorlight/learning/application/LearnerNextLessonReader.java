package tn.esprit.floorlight.learning.application;

import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.LearnerNextLessons;
import tn.esprit.floorlight.learning.domain.NextLessonRule;

/** La prochaine étape de l'Académie, lue sur la progression du moment (EXT-243, B.5). */
@Component
class LearnerNextLessonReader implements LearnerNextLessons {

    private final LearningProgressQueries progress;

    LearnerNextLessonReader(LearningProgressQueries progress) {
        this.progress = progress;
    }

    @Override
    public Optional<NextLesson> nextOf(UUID learnerId) {
        return NextLessonRule.nextOf(progress.progress(learnerId))
                .map(step -> new NextLesson(
                        step.courseLevel().name(),
                        step.courseTitle(),
                        step.lessonSlug(),
                        step.lessonTitle(),
                        step.position(),
                        step.lessonCount(),
                        step.passedCount()));
    }
}
