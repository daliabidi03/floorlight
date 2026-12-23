package tn.esprit.floorlight.challenges.domain;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Le code d'invitation d'un concours privé (EXT-244) : huit signes tirés au hasard, sans ceux qui se
 * confondent à la lecture (0 et O, 1, I et L).
 */
public final class JoinCode {

    public static final int LENGTH = 8;
    private static final String ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private JoinCode() {}

    public static String random() {
        StringBuilder code = new StringBuilder(LENGTH);
        for (int index = 0; index < LENGTH; index++) {
            code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return code.toString();
    }

    /** Le code tel qu'enregistré, à partir de ce que la personne a tapé ou collé. */
    public static String normalize(String typed) {
        return typed == null ? "" : typed.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }
}
