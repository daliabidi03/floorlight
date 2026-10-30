package tn.esprit.floorlight.demo.domain;

import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.demo.domain.DemoClientPlan.PlannedPortfolio;

/**
 * La plateforme vue par un client de démonstration : les mêmes routes de l'API que l'écran
 * Trader, avec son jeton (ADR-017). Aucun raccourci : contrôles, risque, exécution et audit
 * s'appliquent comme pour un vrai client.
 */
public interface DemoPlatform {

    UUID openPortfolio(UUID clientId, PlannedPortfolio portfolio);

    /** Les limites du client, en plus de celles de la plateforme. */
    void replaceRiskLimits(UUID clientId, UUID portfolioId, List<RiskLimit> limits);

    PortfolioView portfolio(UUID clientId, UUID portfolioId);

    List<PendingDemoOrder> pendingOrders(UUID clientId, UUID portfolioId);

    /** Passe l'ordre ; un refus de la plateforme (liquidités, limite de risque) est une réponse. */
    Placement place(UUID clientId, UUID portfolioId, DemoOrder order);

    /** Annule l'ordre ; faux s'il a été exécuté ou a expiré entre-temps. */
    boolean cancel(UUID clientId, UUID orderId);

    /** Les portefeuilles du client. */
    List<UUID> portfolios(UUID clientId);

    /** Les protections encore actives d'un portefeuille (stop-loss, take-profit, suiveur). */
    List<UUID> liveProtections(UUID clientId, UUID portfolioId);

    /** Lève une protection ; faux si elle s'est déclenchée entre-temps. */
    boolean removeProtection(UUID clientId, UUID protectionId);

    /** Une limite de risque, telle que l'écran Portefeuille la règle (RSK-01). */
    record RiskLimit(String kind, String target, String threshold, String severity) {}

    /** Ordre accepté (exécuté ou en attente), ou refusé avec le code de la plateforme. */
    record Placement(boolean isAccepted, String refusalCode) {

        public static Placement accepted() {
            return new Placement(true, null);
        }

        public static Placement refused(String code) {
            return new Placement(false, code);
        }
    }
}
