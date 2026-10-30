package tn.esprit.floorlight.risk;

/**
 * Veille du risque aux cours du moment : chaque portefeuille qui a une position ouverte ou une
 * alerte ouverte est recontrôlé (RSK-04). La plateforme la fait chaque minute ; le rejeu des
 * clients de démonstration (ADR-017) la demande à chaque clôture rejouée.
 */
public interface MarketRiskWatch {

    void sweep();
}
