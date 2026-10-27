package tn.esprit.floorlight.identity.application;

/** Résultat d'une tentative de connexion. Un refus n'est pas une exception : l'échec doit être enregistré. */
public sealed interface LoginOutcome {

    record Authenticated(SessionTokens tokens) implements LoginOutcome {}

    /** Mot de passe correct, code de double authentification attendu. */
    record TotpRequired(String challengeToken) implements LoginOutcome {}

    /** Identifiants incorrects, compte verrouillé ou inactif : toujours le même message (anti-énumération). */
    record Rejected() implements LoginOutcome {}

    record EmailNotVerified() implements LoginOutcome {}
}
