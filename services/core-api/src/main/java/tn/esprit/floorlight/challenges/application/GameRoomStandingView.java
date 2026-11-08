package tn.esprit.floorlight.challenges.application;

import java.util.UUID;

/** Une ligne du classement de la Salle des jeux ; {@code isMe} pour le joueur qui regarde. */
public record GameRoomStandingView(
        int rank, UUID userId, String displayName, boolean isMe, int score, int passedLevels) {}
