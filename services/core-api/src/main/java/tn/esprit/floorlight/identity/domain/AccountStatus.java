package tn.esprit.floorlight.identity.domain;

/** Cycle de vie d'un compte. Le verrouillage temporaire après des échecs est porté par {@code lockedUntil}. */
public enum AccountStatus {
    /** Inscrit, en attente du clic sur le lien de vérification de l'e-mail. */
    PENDING_VERIFICATION,
    /** Collaborateur invité, qui n'a pas encore choisi son mot de passe. */
    INVITED,
    ACTIVE,
    /** Désactivé par un administrateur (archivage) : connexion impossible, données conservées. */
    DISABLED,
    /** Supprimé à la demande du titulaire : données personnelles effacées (SEC-05). */
    DELETED
}
