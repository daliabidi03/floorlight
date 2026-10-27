package tn.esprit.floorlight.identity.domain;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Politique de mot de passe (SEC-01, ADR-005 §2), inspirée du NIST SP 800-63B : la longueur et le
 * refus des mots de passe connus protègent mieux que des règles de composition (« une majuscule, un
 * chiffre… ») qui poussent vers « Motdepasse1! ».
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 12;
    public static final int MAX_LENGTH = 128;
    /** En dessous, un fragment (ex. « jo ») apparaît par hasard dans trop de mots de passe. */
    private static final int MIN_PERSONAL_FRAGMENT_LENGTH = 3;

    private static final int MIN_DISTINCT_CHARACTERS = 4;
    private static final String SERVICE_NAME = "floorlight";
    private static final String COMMON_PASSWORDS_RESOURCE = "/identity/common-passwords.txt";
    private static final Set<String> COMMON_PASSWORDS = loadCommonPasswords();

    private PasswordPolicy() {}

    /** Règles enfreintes, en français ; liste vide si le mot de passe est accepté. */
    public static List<String> violations(String password, String email, String displayName) {
        List<String> violations = new ArrayList<>();
        int length = password == null ? 0 : password.codePointCount(0, password.length());
        if (length < MIN_LENGTH) {
            violations.add("Au moins " + MIN_LENGTH + " caractères (une phrase courte est idéale).");
        }
        if (length > MAX_LENGTH) {
            violations.add("Au plus " + MAX_LENGTH + " caractères.");
        }
        if (password == null || length < MIN_LENGTH || length > MAX_LENGTH) {
            return violations;
        }
        String lowered = password.toLowerCase(Locale.ROOT);
        if (COMMON_PASSWORDS.contains(lowered)) {
            violations.add("Ce mot de passe fait partie des plus utilisés : choisissez-en un autre.");
        }
        if (lowered.contains(SERVICE_NAME)) {
            violations.add("Le mot de passe ne doit pas contenir le nom du service.");
        }
        if (password.chars().distinct().count() < MIN_DISTINCT_CHARACTERS) {
            violations.add("Le mot de passe est trop répétitif.");
        }
        if (containsPersonalFragment(lowered, emailLocalPart(email))
                || containsPersonalFragment(lowered, displayName)) {
            violations.add("Le mot de passe ne doit contenir ni votre e-mail ni votre pseudonyme.");
        }
        return violations;
    }

    private static String emailLocalPart(String email) {
        if (email == null) {
            return null;
        }
        int at = email.indexOf('@');
        return at < 0 ? email : email.substring(0, at);
    }

    private static boolean containsPersonalFragment(String loweredPassword, String fragment) {
        if (fragment == null) {
            return false;
        }
        String loweredFragment = fragment.strip().toLowerCase(Locale.ROOT);
        return loweredFragment.length() >= MIN_PERSONAL_FRAGMENT_LENGTH && loweredPassword.contains(loweredFragment);
    }

    private static Set<String> loadCommonPasswords() {
        InputStream stream = PasswordPolicy.class.getResourceAsStream(COMMON_PASSWORDS_RESOURCE);
        if (stream == null) {
            throw new IllegalStateException(
                    "Liste des mots de passe courants introuvable : " + COMMON_PASSWORDS_RESOURCE);
        }
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            return reader.lines()
                    .map(String::strip)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .map(line -> line.toLowerCase(Locale.ROOT))
                    .collect(Collectors.toUnmodifiableSet());
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
