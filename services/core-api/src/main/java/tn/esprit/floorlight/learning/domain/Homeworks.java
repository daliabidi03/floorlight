package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.learning.domain.HomeworkGrade.BestQuiz;

/** Devoirs enregistrés (port du domaine, réalisé en SQL). */
public interface Homeworks {

    void add(Homework homework);

    void archive(UUID homeworkId, Instant at);

    Optional<Homework> findById(UUID homeworkId);

    /** Les devoirs non archivés, la date de rendu la plus lointaine d'abord. */
    List<Homework> findAll();

    /** Par élève puis par leçon, le meilleur quiz rendu avant la date du devoir. */
    Map<UUID, Map<String, BestQuiz>> bestQuizzesOf(Homework homework);
}
