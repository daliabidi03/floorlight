package tn.esprit.floorlight.identity.domain;

import java.time.Duration;
import java.time.Instant;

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

    /** L'adresse du lien d'invitation, pour le remettre à la main quand aucun e-mail ne part. */
    String invitationLink(String token);

    void sendAccountLockedAlert(String email, String displayName, Duration lockDuration);

    /** Une liaison à un fournisseur attend la confirmation du titulaire (ADR-051 D2). */
    void sendAccountLinkConfirmation(String email, String displayName, String providerLabel, String token);

    /** Un fournisseur vient d'être relié au compte. */
    void sendAccountLinkedNotice(String email, String displayName, String providerLabel);

    /** À la nouvelle adresse : la confirmer pour qu'elle remplace l'actuelle (EXT-52). */
    void sendEmailChangeConfirmation(String newEmail, String displayName, String token);

    /** À l'ancienne adresse : un changement d'adresse a été demandé. */
    void sendEmailChangeNotice(String oldEmail, String displayName, String newEmailHint);

    /** Une connexion depuis un appareil inconnu de ce compte. */
    void sendNewLoginAlert(String email, String displayName, String deviceLabel, Instant at);

    /** La double authentification vient d'être activée ou désactivée. */
    void sendTotpChangedAlert(String email, String displayName, boolean isEnabled);
}
