package tn.esprit.floorlight.market;

import java.util.Optional;

/**
 * Le mode du moteur de marché en ce moment (dernier état publié par market-engine, ADR-107 D2). À ne
 * pas confondre avec le mode d'un prix : en Réel différé, un instrument sans fournisseur réel (actions
 * de la Bourse de Tunis) reste coté en Simulé.
 */
public interface EngineMode {

    /** Vide tant qu'aucun état du fil n'a été reçu. */
    Optional<PriceMode> current();
}
