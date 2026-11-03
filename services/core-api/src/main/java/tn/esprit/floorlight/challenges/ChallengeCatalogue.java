package tn.esprit.floorlight.challenges;

import java.util.List;

/**
 * API du module « Concours et défis » pour les statistiques (ADM-11, ADR-026 D8) : le catalogue
 * des défis, dans l'ordre de l'Arène. Lecture seule.
 */
public interface ChallengeCatalogue {

    List<CatalogueChallenge> challenges();

    /**
     * @param code code enregistré à la réussite ({@code challenge_completions.challenge_code})
     * @param title titre du défi
     * @param badgeName nom du badge qu'il donne
     */
    record CatalogueChallenge(String code, String title, String badgeName) {}
}
