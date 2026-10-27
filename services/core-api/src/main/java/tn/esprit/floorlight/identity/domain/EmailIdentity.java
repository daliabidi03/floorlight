package tn.esprit.floorlight.identity.domain;

import java.util.Locale;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Adresse e-mail telle qu'elle est enregistrée : chiffrée (pour l'afficher et écrire au titulaire)
 * et accompagnée de son empreinte HMAC (pour la retrouver sans la déchiffrer), ADR-005 §3.
 */
public record EmailIdentity(String lookup, SensitiveText encryptedValue) {

    /** Les e-mails sont comparés sans tenir compte des majuscules ni des espaces autour. */
    public static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    public static EmailIdentity of(String email, EmailFingerprint fingerprint) {
        String normalized = normalize(email);
        return new EmailIdentity(fingerprint.of(normalized), new SensitiveText(normalized));
    }
}
