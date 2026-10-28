package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;

/**
 * VaR historique 95 % à 1 jour (F-RSK-02) du portefeuille, avant et après l'ordre envisagé.
 *
 * @param beforeRatio part de la valeur, avant ; zéro sans position
 * @param beforeAmount montant positif, dans la devise du portefeuille
 */
public record VarChange(
        BigDecimal beforeRatio, BigDecimal afterRatio, BigDecimal beforeAmount, BigDecimal afterAmount) {}
