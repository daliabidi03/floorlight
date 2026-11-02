package tn.esprit.floorlight.learning.domain;

import java.util.List;

/**
 * Ce que vérifie un exercice dans le simulateur (FOR-03, ADR-023 D11), avec les seuils qu'il lit.
 * La correction se fait sur l'état réel du compte : ordres, protections et positions.
 */
public enum ExerciseCheck {
    /** Un achat au marché exécuté. */
    MARKET_BUY_FILLED(List.of(), false),
    /** Un ordre d'achat à cours limité en attente, au moins {@code minDistancePercent} sous le dernier cours. */
    LIMIT_BUY_WAITING(List.of("minDistancePercent"), false),
    /** Une vente exécutée qui laisse une partie de la position ouverte. */
    PARTIAL_SALE(List.of(), false),
    /** Un stop-loss entre {@code minPercent} et {@code maxPercent} sous le prix moyen d'achat. */
    STOP_LOSS_BETWEEN(List.of("minPercent", "maxPercent"), false),
    /** Un stop-loss et un take-profit sur une même position, l'objectif au moins {@code minRatio} fois plus loin. */
    REWARD_TO_RISK(List.of("minRatio"), false),
    /** Un stop suiveur entre {@code minPercent} et {@code maxPercent}. */
    TRAILING_STOP_BETWEEN(List.of("minPercent", "maxPercent"), false),
    /** Au moins {@code count} classes d'actifs dans un même portefeuille. */
    ASSET_CLASSES_IN_ONE_PORTFOLIO(List.of("count"), false),
    /** Une position ouverte dans la classe d'actifs de l'exercice. */
    HOLD_ASSET_CLASS(List.of(), true);

    private final List<String> parameterNames;
    private final boolean needsAssetClass;

    ExerciseCheck(List<String> parameterNames, boolean needsAssetClass) {
        this.parameterNames = parameterNames;
        this.needsAssetClass = needsAssetClass;
    }

    public List<String> parameterNames() {
        return parameterNames;
    }

    public boolean needsAssetClass() {
        return needsAssetClass;
    }
}
