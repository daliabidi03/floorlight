package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Un concours dans les statistiques de l'Arène (ADM-11, ADR-026 D8).
 *
 * @param participants inscrits, de la population choisie
 * @param tradingParticipants inscrits dont au moins un ordre a été exécuté dans le portefeuille du
 *     concours
 * @param bestScore meilleur score final (rendement − ½ × drawdown, 0,05 = +5 points), une fois le
 *     classement figé ; {@code null} avant
 * @param medianScore score final médian des inscrits classés ; {@code null} avant le classement figé
 */
public record CompetitionActivity(
        UUID id,
        String title,
        ArenaCompetitionStatus status,
        Instant startsAt,
        Instant endsAt,
        long participants,
        long tradingParticipants,
        Double bestScore,
        Double medianScore) {}
