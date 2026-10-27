package tn.esprit.floorlight.identity.domain;

/**
 * Filtres de la liste des utilisateurs ; un filtre {@code null} est ignoré.
 *
 * @param displayNameFragment partie du pseudonyme, sans tenir compte des majuscules
 * @param emailLookup empreinte de l'e-mail recherché (recherche exacte, l'e-mail étant chiffré)
 */
public record UserSearchCriteria(
        String displayNameFragment, String emailLookup, AccountType accountType, Role role, AccountStatus status) {}
