package tn.esprit.floorlight.identity.domain;

/** Les deux publics de la plateforme (CTX-01) : collaborateurs de l'expert financier et ses clients. */
public enum AccountType {
    /** Collaborateur interne, invité par un administrateur. */
    COLLABORATOR,
    /** Client, inscrit lui-même. */
    CLIENT
}
