package tn.esprit.floorlight.challenges.application;

import java.math.BigDecimal;
import java.util.OptionalDouble;
import java.util.UUID;
import tn.esprit.floorlight.challenges.domain.Standing;

/**
 * Une ligne du classement : rang, pseudonyme, valeur du moment (ou finale), résultat ajusté au
 * risque ; {@code isMe} pour l'élève qui regarde ; le Sharpe quotidien (F-ARN-03) et les ordres
 * exécutés (EXT-155).
 */
public record StandingView(
        int rank,
        UUID userId,
        String displayName,
        boolean isMe,
        BigDecimal totalValue,
        Standing standing,
        OptionalDouble sharpeRatio,
        long orderCount) {}
