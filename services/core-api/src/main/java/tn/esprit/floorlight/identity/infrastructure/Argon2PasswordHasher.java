package tn.esprit.floorlight.identity.infrastructure;

import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.PasswordHasher;

/**
 * Mots de passe hachés en Argon2id (SEC-03), avec les paramètres recommandés par Spring Security :
 * sel de 16 octets, empreinte de 32 octets, 16 Mo de mémoire, 2 itérations. Le sel et les paramètres
 * sont inclus dans l'empreinte : on pourra les renforcer plus tard sans casser les anciens comptes.
 */
@Component
class Argon2PasswordHasher implements PasswordHasher {

    private final Argon2PasswordEncoder encoder = Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8();

    @Override
    public String hash(String rawPassword) {
        return encoder.encode(rawPassword);
    }

    @Override
    public boolean matches(String rawPassword, String passwordHash) {
        return encoder.matches(rawPassword, passwordHash);
    }
}
