package tn.esprit.floorlight.identity.domain;

/** Hachage des mots de passe (Argon2id, ADR-005 §2). */
public interface PasswordHasher {

    String hash(String rawPassword);

    boolean matches(String rawPassword, String passwordHash);
}
