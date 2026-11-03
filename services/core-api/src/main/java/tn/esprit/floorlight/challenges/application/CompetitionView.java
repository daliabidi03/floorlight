package tn.esprit.floorlight.challenges.application;

import java.util.Optional;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.CompetitionStatus;

/** Un concours vu par un élève : son état du moment, ses inscrits, et l'inscription de l'élève. */
public record CompetitionView(
        Competition competition, CompetitionStatus status, int participantCount, Optional<CompetitionEntry> myEntry) {}
