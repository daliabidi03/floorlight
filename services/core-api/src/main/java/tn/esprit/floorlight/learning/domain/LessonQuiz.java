package tn.esprit.floorlight.learning.domain;

import java.util.List;

/** Le quiz d'une leçon (FOR-08) : au moins 5 questions, chacune avec son explication. */
public record LessonQuiz(String lessonSlug, List<QuizQuestion> questions) {

    public static final int MIN_QUESTIONS = 5;

    public LessonQuiz {
        if (questions == null || questions.size() < MIN_QUESTIONS) {
            throw new IllegalArgumentException(lessonSlug + " : au moins " + MIN_QUESTIONS + " questions de quiz");
        }
        questions = List.copyOf(questions);
    }
}
