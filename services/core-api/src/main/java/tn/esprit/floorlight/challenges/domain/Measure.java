package tn.esprit.floorlight.challenges.domain;

/**
 * Ce qu'un défi compte dans l'historique du compte (ADR-026 D5) ; chaque événement compté est
 * daté, pour dater la réussite.
 */
public enum Measure {
    /** Ordres exécutés, même en partie : date de la dernière exécution. */
    EXECUTED_ORDERS,
    /** Classes d'actifs achetées (actions, obligations, matières premières, devises) : date du premier achat de chacune. */
    ASSET_CLASSES_BOUGHT,
    /** Protections posées avec un stop (stop-loss ou suiveur) : date de la pose. */
    STOPS_SET,
    LESSONS_READ,
    LESSON_QUIZZES_PASSED,
    EVALUATIONS_PASSED,
    COMPETITIONS_JOINED,
    /** Concours d'au moins {@link Challenge#PODIUM_MIN_PARTICIPANTS} inscrits fini dans les trois premiers : date de la fin. */
    PODIUMS
}
