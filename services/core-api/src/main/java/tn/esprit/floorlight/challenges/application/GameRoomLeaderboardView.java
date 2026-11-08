package tn.esprit.floorlight.challenges.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Le classement de la Salle des jeux : les premiers ({@code top}), et la ligne du joueur qui
 * regarde ({@code me}), même s'il est plus loin ; {@code asOf} est l'instant de la lecture.
 */
public record GameRoomLeaderboardView(
        Instant asOf, int playerCount, List<GameRoomStandingView> top, Optional<GameRoomStandingView> me) {}
