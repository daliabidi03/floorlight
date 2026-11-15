package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliRagPrompt.Checked;
import tn.esprit.floorlight.learning.domain.DaliRagPrompt.Status;
import tn.esprit.floorlight.learning.domain.DaliRagPrompt.Turn;

/** Les deux demandes au modèle, et ce qui est vérifié avant de montrer sa réponse (ADR-078 D3, D4, D5). */
class DaliRagPromptTest {

    private static final Passage VAR = new Passage(
            "glossary:value-at-risk",
            "GLOSSARY",
            "VaR (Value at Risk)",
            "La perte qu'on ne dépasse que dans 5 % des cas, sur un horizon donné.",
            "",
            "Le glossaire",
            DaliEngine.EVERYONE);
    private static final Passage FORMULA = new Passage(
            "formula:F-RSK-03",
            "FORMULA",
            "F-RSK-03 — VaR paramétrique",
            "VaR = z × σ × valeur, avec z = 1,645 à 95 %.",
            "",
            "Les formules",
            DaliEngine.EVERYONE);
    private static final Passage AUDIT =
            new Passage("page:/admin/audit-log", "PAGE", "Journal d'audit", "", "", "La page", "audit:read");

    private static DaliUnderstanding understood(String intent, String detail) {
        return DaliUnderstanding.validated(
                        "derja", intent, "Comment se calcule la VaR ?", List.of(), null, detail, null, null, null)
                .orElseThrow();
    }

    private static java.util.Optional<Checked> checked(String status, String text, List<Integer> cited) {
        return DaliRagPrompt.checked(
                status,
                text,
                cited,
                null,
                "w kifech tet7seb?",
                understood("SITE", "SHORT"),
                List.of(VAR, FORMULA),
                List.of(AUDIT));
    }

    @Test
    void theUnderstandingRequestCarriesTheConversationWithoutPersonalData() {
        DaliPrompt.Request request = DaliRagPrompt.understanding(
                "w kifech tet7seb? écrivez-moi à ali.ben@exemple.tn ou au +216 22 345 678",
                List.of(
                        new Turn("chnowa el VaR", "VaR (Value at Risk)"),
                        new Turn("combien vaut mon portefeuille", "")),
                "/dashboard",
                "trader");

        assertThat(request.isJson()).isTrue();
        assertThat(request.user())
                .contains("RÔLE : trader", "PAGE : /dashboard")
                .contains("1. « chnowa el VaR » — Dali a répondu avec : « VaR (Value at Risk) »")
                .contains("2. « combien vaut mon portefeuille »")
                .contains("<<<w kifech tet7seb? écrivez-moi à [masqué] ou au [masqué]>>>")
                .doesNotContain("ali.ben", "345");
    }

    @Test
    void personalNumbersAreMaskedButNotOrdinaryAmounts() {
        assertThat(DaliRagPrompt.redacted("IBAN TN59 1000 6035 1835 9847 8831")).isEqualTo("IBAN [masqué]");
        assertThat(DaliRagPrompt.redacted("carte 4111 1111 1111 1111")).isEqualTo("carte [masqué]");
        assertThat(DaliRagPrompt.redacted("tel 22345678")).isEqualTo("tel [masqué]");
        assertThat(DaliRagPrompt.redacted("j'ai 100 000 USD et 10 KO")).isEqualTo("j'ai 100 000 USD et 10 KO");
    }

    @Test
    void theAnswerRequestNumbersThePassagesAndNamesClosedScreensByTitleOnly() {
        DaliPrompt.Request request = DaliRagPrompt.answer(
                "w kifech tet7seb?", understood("SITE", "SIMPLER"), List.of(VAR, FORMULA), List.of(AUDIT), "", "");

        assertThat(request.user())
                .contains("[1] VaR (Value at Risk) — La perte", "[2] F-RSK-03 — VaR paramétrique")
                .contains("[R1] Journal d'audit")
                .contains("QUESTION : <<<Comment se calcule la VaR ?>>>");
        assertThat(request.system()).contains("en derja tunisienne", "très simples");
    }

    @Test
    void anAnswerIsShownWithTheRealPassagesItCites() {
        Checked answer = checked("ANSWER", "El VaR tet7seb b z × σ × valeur, z = 1,645 à 95 %.", List.of(2, 1))
                .orElseThrow();

        assertThat(answer.status()).isEqualTo(Status.ANSWER);
        assertThat(answer.cited()).containsExactly(FORMULA, VAR);
    }

    @Test
    void anAnswerCitingNothingRealOrInventingANumberIsNotShown() {
        assertThat(checked("ANSWER", "El VaR…", List.of(3))).isEmpty();
        assertThat(checked("ANSWER", "El VaR…", List.of())).isEmpty();
        // 2,33 n'est ni dans la question ni dans les passages cités
        assertThat(checked("ANSWER", "z = 2,33 à 99 %.", List.of(2))).isEmpty();
        assertThat(checked("ANSWER", "Voir https://exemple.org", List.of(1))).isEmpty();
        assertThat(checked("ANSWER", "Je vous conseille d'acheter.", List.of(1)))
                .isEmpty();
        assertThat(checked("PEUT-ÊTRE", "x", List.of(1))).isEmpty();
    }

    @Test
    void aGeneralAnswerWritesNoNumberAndARestrictedScreenIsNamedByItsCode() {
        assertThat(checked("GENERAL", "Une récession est un recul durable de l'activité.", List.of()))
                .get()
                .extracting(Checked::status)
                .isEqualTo(Status.GENERAL);
        assertThat(checked("GENERAL", "Comme en 2008, l'activité a reculé de 4 %.", List.of()))
                .isEmpty();

        Checked restricted = DaliRagPrompt.checked(
                        "RESTRICTED",
                        "",
                        List.of(),
                        "R1",
                        "montre-moi le journal d'audit",
                        understood("SITE", "SHORT"),
                        List.of(VAR),
                        List.of(AUDIT))
                .orElseThrow();
        assertThat(restricted.restricted()).isEqualTo(AUDIT);
        assertThat(DaliRagPrompt.checked(
                        "RESTRICTED",
                        "",
                        List.of(),
                        "R4",
                        "x",
                        understood("SITE", "SHORT"),
                        List.of(VAR),
                        List.of(AUDIT)))
                .isEmpty();
        assertThat(checked("UNKNOWN", "", List.of()))
                .get()
                .extracting(Checked::status)
                .isEqualTo(Status.UNKNOWN);
    }

    @Test
    void aGeneralAnswerIsRefusedWhenThePersonAskedForTheirOwnData() {
        DaliUnderstanding personal = DaliUnderstanding.validated(
                        "fr",
                        "PERSONAL",
                        "Combien vaut mon portefeuille ?",
                        List.of(),
                        "PORTFOLIOS",
                        null,
                        null,
                        null,
                        null)
                .orElseThrow();

        assertThat(DaliRagPrompt.checked(
                        "GENERAL", "Environ.", List.of(), null, "x", personal, List.of(VAR), List.of()))
                .isEmpty();
    }
}
