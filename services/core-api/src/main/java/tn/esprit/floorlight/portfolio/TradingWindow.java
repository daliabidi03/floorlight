package tn.esprit.floorlight.portfolio;

import java.time.Instant;

/**
 * Fenêtre de trading d'un portefeuille de concours (ADR-026 D1) : de l'ouverture (comprise) à la
 * fermeture (exclue).
 */
public record TradingWindow(Instant opensAt, Instant closesAt) {

    public boolean contains(Instant moment) {
        return !moment.isBefore(opensAt) && moment.isBefore(closesAt);
    }

    /** Pourquoi aucun ordre ne passe à cet instant, en français. */
    public String closedReason(Instant moment) {
        return moment.isBefore(opensAt)
                ? "Ce portefeuille de concours ne se trade que pendant le concours : il n'a pas encore commencé."
                : "Ce portefeuille de concours ne se trade que pendant le concours : il est terminé.";
    }
}
