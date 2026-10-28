package tn.esprit.floorlight.risk.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.risk.domain.Composition;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;

/** Passages communs entre le portefeuille, le domaine du risque et market-engine. */
final class RiskInputs {

    /** Parts et ratios : 6 décimales, comme en base. */
    static final int RATIO_SCALE = 6;

    private RiskInputs() {}

    static Composition compositionOf(HoldingsSnapshot snapshot) {
        return new Composition(
                snapshot.referenceCurrency(),
                snapshot.cash(),
                snapshot.holdings().stream()
                        .map(holding -> new Composition.Holding(
                                holding.symbol(),
                                holding.assetClass(),
                                holding.exposureCurrency(),
                                holding.quantity(),
                                holding.value()))
                        .toList());
    }

    static RiskQuery queryOf(Composition composition) {
        return new RiskQuery(
                composition.referenceCurrency(),
                composition.cash(),
                composition.holdings().stream()
                        .map(holding -> new RiskHolding(holding.symbol(), holding.quantity(), holding.value()))
                        .toList());
    }

    /** La VaR historique 95 % à 1 jour (F-RSK-02) ; vide si l'historique est trop court. */
    static Optional<Loss> historicalLoss(RiskReport report) {
        return report.portfolio()
                .flatMap(indicators -> indicators.losses().stream()
                        .filter(loss -> loss.method() == VarMethod.HISTORICAL)
                        .findFirst());
    }

    static BigDecimal ratio(double value) {
        return BigDecimal.valueOf(value).setScale(RATIO_SCALE, RoundingMode.HALF_EVEN);
    }
}
