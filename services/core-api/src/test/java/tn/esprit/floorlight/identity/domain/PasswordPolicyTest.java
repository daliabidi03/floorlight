package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Politique de mot de passe (SEC-01, ADR-005 §2). */
class PasswordPolicyTest {

    private static final String EMAIL = "yasmine.trabelsi@floorlight.test";
    private static final String DISPLAY_NAME = "Yasmine";

    @Test
    void acceptsALongPassphrase() {
        assertThat(PasswordPolicy.violations("les cours montent au printemps", EMAIL, DISPLAY_NAME))
                .isEmpty();
    }

    @Test
    void requiresAtLeastTwelveCharacters() {
        assertThat(PasswordPolicy.violations("Court-11car", EMAIL, DISPLAY_NAME))
                .containsExactly("Au moins 12 caractères (une phrase courte est idéale).");
        assertThat(PasswordPolicy.violations("Exactement12", EMAIL, DISPLAY_NAME))
                .isEmpty();
    }

    @Test
    void countsCharactersNotBytes() {
        // 12 caractères accentués = 24 octets en UTF-8, mais bien 12 caractères
        assertThat(PasswordPolicy.violations("éàèùâêîôûëïç", EMAIL, DISPLAY_NAME))
                .isEmpty();
    }

    @Test
    void rejectsMoreThan128Characters() {
        assertThat(PasswordPolicy.violations("a1b2c3d4".repeat(17), EMAIL, DISPLAY_NAME))
                .containsExactly("Au plus 128 caractères.");
    }

    @Test
    void rejectsCommonPasswordsWhateverTheirCase() {
        assertThat(PasswordPolicy.violations("AzertyUiop123", EMAIL, DISPLAY_NAME))
                .contains("Ce mot de passe fait partie des plus utilisés : choisissez-en un autre.");
        assertThat(PasswordPolicy.violations("1q2w3e4r5t6y", EMAIL, DISPLAY_NAME))
                .isNotEmpty();
    }

    @Test
    void rejectsTheServiceName() {
        assertThat(PasswordPolicy.violations("mon-Floorlight-2026", EMAIL, DISPLAY_NAME))
                .contains("Le mot de passe ne doit pas contenir le nom du service.");
    }

    @Test
    void rejectsRepetitivePasswords() {
        assertThat(PasswordPolicy.violations("abababababab", EMAIL, DISPLAY_NAME))
                .contains("Le mot de passe est trop répétitif.");
    }

    @Test
    void rejectsTheEmailOrTheDisplayName() {
        String expected = "Le mot de passe ne doit contenir ni votre e-mail ni votre pseudonyme.";

        assertThat(PasswordPolicy.violations("yasmine.trabelsi-2026", EMAIL, "Autre"))
                .contains(expected);
        assertThat(PasswordPolicy.violations("super YASMINE de Tunis", EMAIL, DISPLAY_NAME))
                .contains(expected);
    }

    @Test
    void ignoresVeryShortPersonalFragments() {
        assertThat(PasswordPolicy.violations("les cours montent au printemps", "jo@floorlight.test", "Al"))
                .isEmpty();
    }

    @Test
    void reportsAMissingPassword() {
        assertThat(PasswordPolicy.violations(null, EMAIL, DISPLAY_NAME)).hasSize(1);
    }
}
