package tn.esprit.floorlight.risk.application;

import java.util.List;
import tn.esprit.floorlight.risk.domain.RiskSnapshot;

/** Les dernières exécutions d'un portefeuille et leur effet sur le risque, plus récentes d'abord. */
public record PostTradeReviews(String referenceCurrency, List<RiskSnapshot> reviews) {}
