package tn.esprit.floorlight.shared;

import java.util.Objects;

/**
 * Texte sensible (e-mail, secret 2FA) : chiffré automatiquement en AES-GCM quand il est enregistré
 * en base, par un convertisseur JPA (SEC-03, ADR-005 §3). Son {@code toString} ne révèle jamais la
 * valeur : un objet journalisé par erreur ne fuit pas.
 */
public record SensitiveText(String value) {

    public SensitiveText {
        Objects.requireNonNull(value, "value");
    }

    @Override
    public String toString() {
        return "SensitiveText[masqué]";
    }
}
