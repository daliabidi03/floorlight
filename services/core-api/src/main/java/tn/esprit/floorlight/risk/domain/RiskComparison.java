package tn.esprit.floorlight.risk.domain;

/** Rapports de risque du portefeuille avant et après un ordre envisagé (RSK-01). */
public record RiskComparison(RiskReport before, RiskReport after) {}
