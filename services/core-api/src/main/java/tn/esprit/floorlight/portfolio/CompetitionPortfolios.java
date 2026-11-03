package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour l'Arène (FOR-06, ADR-026 D1) : ouvrir le portefeuille dédié
 * d'une inscription à un concours, et lire la valeur du moment des portefeuilles d'un classement.
 */
public interface CompetitionPortfolios {

    /**
     * Ouvre le portefeuille de concours, dans la transaction en cours : capital et devise du
     * concours, trading seulement dans {@code window}. Le nom est rendu unique parmi les
     * portefeuilles du propriétaire (« Mon concours (2) »). {@code ownerRoles} : pour le journal
     * d'audit.
     *
     * @return l'identifiant du portefeuille ouvert
     */
    UUID open(
            UUID ownerId,
            Set<String> ownerRoles,
            String name,
            String referenceCurrency,
            BigDecimal initialCapital,
            TradingWindow window);

    /**
     * Valeur totale du moment de chaque portefeuille demandé, dans sa devise : liquidités et
     * positions au dernier cours (F-TRD-02). Un identifiant inconnu est absent du résultat.
     */
    Map<UUID, BigDecimal> totalValues(Collection<UUID> portfolioIds);
}
