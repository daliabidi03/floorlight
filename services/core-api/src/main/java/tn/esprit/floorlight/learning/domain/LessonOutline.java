package tn.esprit.floorlight.learning.domain;

/** Une leçon telle qu'un parcours la présente : sans son contenu. */
public record LessonOutline(
        String slug, String title, String summary, int durationMinutes, LessonAssetClass assetClass) {}
