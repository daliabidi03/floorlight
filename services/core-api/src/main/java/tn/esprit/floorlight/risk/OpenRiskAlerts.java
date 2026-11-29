package tn.esprit.floorlight.risk;

import java.util.Map;
import java.util.UUID;

/** API du module « Risque » pour l'administration (ADM-09) : qui a une limite dépassée en ce moment. */
public interface OpenRiskAlerts {

    /** Nombre d'alertes encore ouvertes de chaque propriétaire qui en a au moins une. */
    Map<UUID, Long> countByOwner();

    /** Nombre d'alertes encore ouvertes d'un portefeuille (Radar du Command Center, EXT-243). */
    long countOpenOf(UUID portfolioId);
}
