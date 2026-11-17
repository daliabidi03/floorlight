package tn.esprit.floorlight.challenges.domain;

import java.math.BigDecimal;
import java.time.Duration;

/** Les bornes d'un concours (FOR-06, ADR-026). */
public final class CompetitionRules {

    public static final int MAX_TITLE_LENGTH = 80;
    public static final int MAX_DESCRIPTION_LENGTH = 1000;
    public static final int MAX_RULES_LENGTH = 2000;
    public static final Duration MIN_DURATION = Duration.ofHours(1);
    public static final Duration MAX_DURATION = Duration.ofDays(366);
    public static final BigDecimal MIN_CAPITAL = new BigDecimal("100");
    public static final BigDecimal MAX_CAPITAL = new BigDecimal("1000000000");
    /** Valeur des portefeuilles relevée chaque heure pendant le concours (ADR-026 D2). */
    public static final Duration SNAPSHOT_INTERVAL = Duration.ofHours(1);
    /** Chaque point de perte maximale coûte un demi-point de rendement (F-ARN-01). */
    public static final double DRAWDOWN_WEIGHT = 0.5;
    /**
     * Les inscriptions ferment quand il reste moins d'un cinquième du concours (EXT-156) : on ne
     * rejoint pas un concours presque fini pour décrocher un rang sur un seul ordre heureux.
     */
    public static final double LATE_ENTRY_SHARE = 0.2;

    private CompetitionRules() {}
}
