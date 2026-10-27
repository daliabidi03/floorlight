package tn.esprit.floorlight.support;

import java.time.Duration;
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
    public synchronized void sendAccountLockedAlert(String email, String displayName, Duration lockDuration) {
        sent.add(new SentEmail("ACCOUNT_LOCKED", email, displayName, null));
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
