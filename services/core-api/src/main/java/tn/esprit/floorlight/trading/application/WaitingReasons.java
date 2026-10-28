package tn.esprit.floorlight.trading.application;

import tn.esprit.floorlight.trading.domain.WaitReason;

/** Explications, en français simple, de l'attente d'un ordre. */
final class WaitingReasons {

    static final String PRICE_UNAVAILABLE = "PRICE_UNAVAILABLE";
    static final String EXCHANGE_RATE_UNAVAILABLE = "EXCHANGE_RATE_UNAVAILABLE";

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

    static String exchangeRateUnavailable(String from, String to) {
        return "Taux de change " + from + " → " + to + " pas encore reçu : l'ordre attend le prochain.";
    }
}
