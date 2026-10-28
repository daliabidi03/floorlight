package tn.esprit.floorlight.trading.domain;

/** Qui a créé l'ordre : l'utilisateur, ou une protection de sa position (RSK-03). */
public enum OrderSource {
    MANUAL,
    STOP_LOSS,
    TAKE_PROFIT,
    TRAILING_STOP
}
