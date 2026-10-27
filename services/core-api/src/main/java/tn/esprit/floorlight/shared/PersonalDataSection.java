package tn.esprit.floorlight.shared;

import java.util.UUID;

/**
 * Une partie des données personnelles d'un utilisateur, pour l'export de son compte (SEC-05). Chaque
 * module qui détient des données sur l'utilisateur fournit sa section ; l'export les rassemble.
 */
public interface PersonalDataSection {

    /** Nom de la section dans le fichier exporté (ex. « compte », « journalAudit »). */
    String name();

    /** Données de la section, prêtes à être écrites en JSON. */
    Object exportFor(UUID userId);
}
