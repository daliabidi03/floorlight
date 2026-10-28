package tn.esprit.floorlight.portfolio.domain;

/** Pourquoi une position est fermée : revenue à zéro par les ordres, ou retirée par la réinitialisation. */
public enum CloseReason {
    TRADED,
    RESET
}
