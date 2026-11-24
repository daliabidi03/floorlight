package tn.esprit.floorlight.market;

import java.util.Optional;

/**
 * Le mode du moteur de marché qui a produit un prix (ADR-107 D1) : Simulé, Rejeu historique ou Réel
 * différé. Un prix calculé sur la courbe officielle (obligation) n'existe qu'en Réel différé : son mode
 * est Réel différé.
 *
 * <p>Un ordre et une protection ne s'exécutent qu'avec un prix de leur mode (ADR-107 D2) : un
 * changement de mode du moteur ne les exécute jamais aux prix d'un autre mode.
 */
public enum PriceMode {
    SIMULATED,
    HISTORICAL_REPLAY,
    REAL_DELAYED;

    /** Le mode des ordres et des protections enregistrés avant l'ADR-107 : le plus prudent, le réel. */
    public static final PriceMode BEFORE_RECORDING = REAL_DELAYED;

    private static final String COMPUTED_FROM_CURVE = "COMPUTED_FROM_CURVE";

    /**
     * Le mode d'une source de prix ({@code SIMULATED}, {@code HISTORICAL_REPLAY}, {@code REAL_DELAYED},
     * {@code COMPUTED_FROM_CURVE}) ; vide pour une source vide (non enregistrée) ou inconnue.
     */
    public static Optional<PriceMode> ofSource(String source) {
        if (source == null) {
            return Optional.empty();
        }
        if (COMPUTED_FROM_CURVE.equals(source)) {
            return Optional.of(REAL_DELAYED);
        }
        for (PriceMode mode : values()) {
            if (mode.name().equals(source)) {
                return Optional.of(mode);
            }
        }
        return Optional.empty();
    }

    /** Le libellé de l'écran et des avis (« Rejeu historique »). */
    public String label() {
        return switch (this) {
            case SIMULATED -> "Simulé";
            case HISTORICAL_REPLAY -> "Rejeu historique";
            case REAL_DELAYED -> "Réel différé";
        };
    }
}
