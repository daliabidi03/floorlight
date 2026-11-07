package tn.esprit.floorlight.trading.domain;

/** Ce que le coach peut dire d'une habitude : rien n'est affirmé sur trop peu de positions. */
public enum HabitVerdict {
    DETECTED,
    NOT_DETECTED,
    NOT_ENOUGH_DATA
}
