package tn.esprit.floorlight.learning.domain;

/** Une leçon et sa place : son parcours et son rang dans ce parcours (à partir de 1). */
public record PlacedLesson(CourseLevel level, int position, Lesson lesson) {}
