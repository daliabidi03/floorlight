package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;

/**
 * Une limite et la part qu'elle encadre, avant et après l'ordre envisagé.
 *
 * @param subject instrument, classe d'actifs ou devise mesurés ; vide pour la VaR du portefeuille
 */
public record LimitUsage(LimitLevels levels, Optional<String> subject, BigDecimal before, BigDecimal after) {

    public RiskLimitKind kind() {
        return levels.kind();
    }

    /** Score de 0 à 100 de la part après l'ordre (F-RSK-11), à l'unité, au plus proche pair. */
    public int scoreAfter() {
        return levels.score(after).setScale(0, RoundingMode.HALF_EVEN).intValueExact();
    }

    public LimitLevel levelAfter() {
        return levels.levelOf(after);
    }

    /**
     * Bloque l'ordre : seuil de blocage franchi après l'ordre, et part aggravée par l'ordre. Une vente
     * qui réduit une position déjà trop lourde n'est jamais bloquée.
     */
    public boolean isBlocking() {
        return levelAfter() == LimitLevel.BLOCKING && after.compareTo(before) > 0;
    }
}
