package tn.esprit.floorlight.trading.application;

import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.trading.domain.WaitReason;

/** Explications, en français simple, de l'attente d'un ordre. */
final class WaitingReasons {

    static final String PRICE_UNAVAILABLE = "PRICE_UNAVAILABLE";
    static final String EXCHANGE_RATE_UNAVAILABLE = "EXCHANGE_RATE_UNAVAILABLE";

    /** Le moteur a changé de mode : l'ordre attend un prix du mode de son passage (ADR-107 D2). */
    static final String MARKET_MODE_CHANGED = "MARKET_MODE_CHANGED";

    private WaitingReasons() {}

    static String explain(WaitReason reason) {
        return switch (reason) {
            case MARKET_CLOSED -> "La place est fermée : l'ordre sera exécuté à son ouverture.";
            case STOP_NOT_TRIGGERED -> "Le cours n'a pas encore atteint le seuil de déclenchement.";
            case LIMIT_NOT_REACHED -> "Le cours n'a pas encore atteint votre limite.";
        };
    }

    static String priceUnavailable(String symbol) {
        return "Aucun prix reçu pour " + symbol + " : l'ordre attend le prochain.";
    }

    /** « Ordre passé en Réel différé : il attend le retour de ce mode (le moteur est en Rejeu historique). » */
    static String marketModeChanged(PriceMode required, PriceMode current) {
        return "Ordre passé en " + required.label() + " : il est suspendu tant que le moteur est en " + current.label()
                + ", et reprend au retour du mode " + required.label() + ".";
    }

    static String exchangeRateUnavailable(String from, String to) {
        return "Taux de change " + from + " → " + to + " pas encore reçu : l'ordre attend le prochain.";
    }
}
