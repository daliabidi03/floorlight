package tn.esprit.floorlight.risk.application;

import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.risk.domain.RiskReport;

/** Le rapport de risque, avec la composition du portefeuille qu'il évalue. */
public record PortfolioRisk(HoldingsSnapshot holdings, RiskReport report) {}
