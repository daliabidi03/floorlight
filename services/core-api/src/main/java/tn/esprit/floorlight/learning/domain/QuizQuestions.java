package tn.esprit.floorlight.learning.domain;

import java.util.List;

/** Les questions des quiz (FOR-08), réponses comprises : seul le serveur les lit. */
public interface QuizQuestions {

    /** Le quiz d'une leçon, dans l'ordre ; vide si la leçon n'existe pas. */
    List<StoredQuestion> findByLesson(String lessonSlug);

    /** Toutes les questions des leçons d'un parcours : la réserve de son évaluation finale. */
    List<StoredQuestion> findByCourse(CourseLevel level);

    /** Les questions désignées, dans l'ordre donné. */
    List<StoredQuestion> findByRefs(List<QuestionRef> refs);
}
