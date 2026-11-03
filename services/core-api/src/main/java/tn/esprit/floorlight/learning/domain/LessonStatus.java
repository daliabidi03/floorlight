package tn.esprit.floorlight.learning.domain;

/**
 * Où en est une leçon (ADM-03, ADR-027 D2) : un brouillon que seuls les formateurs voient, une
 * leçon publiée que suivent les élèves, ou une leçon archivée, retirée des élèves sans rien perdre
 * de leur historique.
 */
public enum LessonStatus {
    DRAFT,
    PUBLISHED,
    ARCHIVED
}
