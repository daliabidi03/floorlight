package tn.esprit.floorlight.identity.domain;

/** Empreinte HMAC-SHA256 d'un e-mail normalisé, calculée avec une clé secrète (ADR-005 §3). */
public interface EmailFingerprint {

    String of(String normalizedEmail);
}
