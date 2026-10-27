package tn.esprit.floorlight.identity.domain;

import java.time.Duration;

/**
 * E-mails envoyés au titulaire d'un compte. Ils partent après la validation de la transaction : un
 * e-mail n'est jamais envoyé pour une action annulée. Les jetons ne sont jamais enregistrés en clair.
 */
public interface IdentityMailer {

    void sendEmailVerification(String email, String displayName, String token);

    /** Quelqu'un a tenté de créer un compte avec une adresse déjà inscrite (anti-énumération). */
    void sendRegistrationAttemptNotice(String email, String displayName);

    void sendPasswordReset(String email, String displayName, String token);

    void sendInvitation(String email, String displayName, String token);

    void sendAccountLockedAlert(String email, String displayName, Duration lockDuration);
}
