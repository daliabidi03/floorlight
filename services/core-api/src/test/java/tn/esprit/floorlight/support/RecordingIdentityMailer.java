package tn.esprit.floorlight.support;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.identity.domain.IdentityMailer;

/** Remplace l'envoi SMTP dans les tests : chaque e-mail est gardé en mémoire pour être vérifié. */
public class RecordingIdentityMailer implements IdentityMailer {

    /** Un e-mail « envoyé ». {@code token} est vide pour les e-mails sans lien. */
    public record SentEmail(String kind, String recipient, String displayName, String token) {}

    private final List<SentEmail> sent = new ArrayList<>();

    @Override
    public synchronized void sendEmailVerification(String email, String displayName, String token) {
        sent.add(new SentEmail("EMAIL_VERIFICATION", email, displayName, token));
    }

    @Override
    public synchronized void sendRegistrationAttemptNotice(String email, String displayName) {
        sent.add(new SentEmail("REGISTRATION_ATTEMPT", email, displayName, null));
    }

    @Override
    public synchronized void sendPasswordReset(String email, String displayName, String token) {
        sent.add(new SentEmail("PASSWORD_RESET", email, displayName, token));
    }

    @Override
    public synchronized void sendInvitation(String email, String displayName, String token) {
        sent.add(new SentEmail("INVITATION", email, displayName, token));
    }

    @Override
    public String invitationLink(String token) {
        return "https://floorlight.test/accept-invitation#token=" + token;
    }

    @Override
    public synchronized void sendAccountLockedAlert(String email, String displayName, Duration lockDuration) {
        sent.add(new SentEmail("ACCOUNT_LOCKED", email, displayName, null));
    }

    @Override
    public synchronized void sendAccountLinkConfirmation(
            String email, String displayName, String providerLabel, String token) {
        sent.add(new SentEmail("ACCOUNT_LINK_CONFIRMATION", email, displayName, token));
    }

    @Override
    public synchronized void sendAccountLinkedNotice(String email, String displayName, String providerLabel) {
        sent.add(new SentEmail("ACCOUNT_LINKED", email, displayName, null));
    }

    @Override
    public synchronized void sendEmailChangeConfirmation(String newEmail, String displayName, String token) {
        sent.add(new SentEmail("EMAIL_CHANGE_CONFIRMATION", newEmail, displayName, token));
    }

    @Override
    public synchronized void sendEmailChangeNotice(String oldEmail, String displayName, String newEmailHint) {
        sent.add(new SentEmail("EMAIL_CHANGE_NOTICE", oldEmail, displayName, null));
    }

    @Override
    public synchronized void sendNewLoginAlert(String email, String displayName, String deviceLabel, Instant at) {
        sent.add(new SentEmail("NEW_LOGIN", email, displayName, null));
    }

    @Override
    public synchronized void sendTotpChangedAlert(String email, String displayName, boolean isEnabled) {
        sent.add(new SentEmail(isEnabled ? "TOTP_ENABLED" : "TOTP_DISABLED", email, displayName, null));
    }

    /** Dernier e-mail de ce type envoyé à cette adresse. */
    public synchronized Optional<SentEmail> last(String kind, String recipient) {
        return sent.reversed().stream()
                .filter(email -> email.kind().equals(kind) && email.recipient().equals(recipient))
                .findFirst();
    }

    public synchronized List<SentEmail> sentTo(String recipient) {
        return sent.stream()
                .filter(email -> email.recipient().equals(recipient))
                .toList();
    }
}
