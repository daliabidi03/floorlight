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

    /** Domaines réservés aux essais (RFC 2606, RFC 6761) : aucune vraie boîte n'y reçoit de courrier. */
    private static final java.util.List<String> RESERVED_TEST_DOMAINS =
            java.util.List.of(".test", ".example", ".invalid");

    /** Vrai pour une adresse d'un domaine réservé aux essais : celles des parcours automatiques (AUD-28). */
    public boolean isReservedForTests() {
        String address = encryptedValue.value();
        return RESERVED_TEST_DOMAINS.stream().anyMatch(address::endsWith);
    }

    public static EmailIdentity of(String email, EmailFingerprint fingerprint) {
        String normalized = normalize(email);
        return new EmailIdentity(fingerprint.of(normalized), new SensitiveText(normalized));
    }
}
