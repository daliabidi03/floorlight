package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Règles chiffrées des portefeuilles, nommées une seule fois (CLAUDE.md §7 : pas de nombre magique). */
public final class PortfolioRules {

    /** Portefeuilles par utilisateur : un par stratégie ou par concours suffit (TRD-04). */
    public static final int MAX_PORTFOLIOS_PER_USER = 10;
    /** Capital initial : de 100 à 1 milliard d'unités de la devise de référence. */
    public static final BigDecimal MIN_INITIAL_CAPITAL = new BigDecimal("100");

    public static final BigDecimal MAX_INITIAL_CAPITAL = new BigDecimal("1000000000");
    public static final int MAX_NAME_LENGTH = 60;
    /** Portefeuille d'exemple de {@code task seed} (EXT-28, ADR-045). */
    public static final String EXAMPLE_NAME = "Portefeuille d'exemple";

    public static final BigDecimal EXAMPLE_CAPITAL = new BigDecimal("100000");
    /** Arrondi de tout montant d'argent : au plus proche pair (CLAUDE.md §9). */
    public static final RoundingMode ROUNDING = RoundingMode.HALF_EVEN;

    private PortfolioRules() {}
}
