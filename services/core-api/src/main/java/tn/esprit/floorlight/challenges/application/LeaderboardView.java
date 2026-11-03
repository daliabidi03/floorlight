package tn.esprit.floorlight.challenges.application;

import java.time.Instant;
import java.util.List;

/**
 * Le classement d'un concours : figé à la fin ({@code isFinal}), sinon en direct, à la valeur du
 * moment ; {@code asOf} est l'instant des valeurs.
 */
public record LeaderboardView(
        CompetitionView competition, boolean isFinal, Instant asOf, List<StandingView> standings) {}
