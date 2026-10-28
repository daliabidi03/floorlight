package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;

/** Ce que le portefeuille a fait d'une exécution : inscrite, ou refusée avec une explication. */
public sealed interface LedgerOutcome {

    /**
     * Exécution inscrite : liquidités, position et journal mis à jour.
     *
     * @param settlement montant converti en devise du portefeuille (positif)
     * @param fee frais convertis (positifs ou nuls)
     * @param realizedPnl gain ou perte réalisé par une vente (0 pour un achat)
     */
    record Recorded(BigDecimal settlement, BigDecimal fee, BigDecimal cashAfter, BigDecimal realizedPnl)
            implements LedgerOutcome {}

    /** Exécution refusée : rien n'a changé (liquidités insuffisantes, vente à découvert). */
    record Refused(String code, String detail) implements LedgerOutcome {}
}
