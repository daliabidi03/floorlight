package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.util.Currency;

/** Devises de référence d'un portefeuille (ADR-012 D2) : ses liquidités y sont tenues. */
public enum ReferenceCurrency {
    USD,
    EUR,
    GBP,
    JPY,
    CHF,
    TND;

    /** Décimales officielles de la devise (ISO 4217) : 0 pour le yen, 3 pour le dinar, 2 sinon. */
    public int minorUnits() {
        return Currency.getInstance(name()).getDefaultFractionDigits();
    }

    /** Un montant arrondi à la plus petite unité de la devise, au plus proche pair (CLAUDE.md §9). */
    public BigDecimal round(BigDecimal amount) {
        return amount.setScale(minorUnits(), PortfolioRules.ROUNDING);
    }
}
