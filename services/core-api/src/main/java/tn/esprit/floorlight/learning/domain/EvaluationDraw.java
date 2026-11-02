package tn.esprit.floorlight.learning.domain;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.random.RandomGenerator;

/**
 * Le tirage d'une évaluation de fin de parcours (FOR-08, ADR-023 D8) : des questions des quiz de
 * ses leçons, réparties sur toutes les leçons (une par leçon, dans un ordre tiré au sort, puis on
 * recommence) pour que l'évaluation couvre tout le parcours. Chaque tentative a son tirage.
 */
public final class EvaluationDraw {

    private EvaluationDraw() {}

    public static List<QuestionRef> draw(List<QuestionRef> pool, int count, RandomGenerator random) {
        Map<String, List<QuestionRef>> byLesson = new LinkedHashMap<>();
        for (QuestionRef ref : pool) {
            byLesson.computeIfAbsent(ref.lessonSlug(), slug -> new ArrayList<>())
                    .add(ref);
        }
        List<List<QuestionRef>> lessons = new ArrayList<>(byLesson.values());
        lessons.forEach(questions -> shuffle(questions, random));
        shuffle(lessons, random);
        List<QuestionRef> drawn = new ArrayList<>();
        for (int round = 0; drawn.size() < count && drawn.size() < pool.size(); round++) {
            for (List<QuestionRef> questions : lessons) {
                if (drawn.size() == count) {
                    break;
                }
                if (round < questions.size()) {
                    drawn.add(questions.get(round));
                }
            }
        }
        return drawn;
    }

    /** Mélange de Fisher-Yates avec le générateur donné (un test fixe sa graine). */
    private static <T> void shuffle(List<T> values, RandomGenerator random) {
        for (int index = values.size() - 1; index > 0; index--) {
            Collections.swap(values, index, random.nextInt(index + 1));
        }
    }
}
