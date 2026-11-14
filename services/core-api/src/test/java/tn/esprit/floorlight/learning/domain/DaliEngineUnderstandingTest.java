package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliEngine.Answer;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliEngine.Question;

/** Ce que le moteur comprend au-delà des mots exacts : fautes, page ouverte, ambiguïté, suite (EXT-103). */
class DaliEngineUnderstandingTest {

    private static Passage glossary(String code, String title, String text) {
        return new Passage("glossary:" + code, "GLOSSARY", title, text, "", "Le glossaire", DaliEngine.EVERYONE);
    }

    private static final Passage BOLLINGER =
            glossary("bollinger-bands", "Bandes de Bollinger", "Une moyenne mobile entourée de deux écarts-types.");
    private static final Passage CALL = glossary("call-option", "Option d'achat (call)", "Le droit d'acheter.");
    private static final Passage PUT = glossary("put-option", "Option de vente (put)", "Le droit de vendre.");
    private static final Passage COST_OF_RISK = glossary("cost-of-risk", "Coût du risque", "Les pertes de crédit.");
    private static final Passage RISK_LIGHT = glossary("risk-light", "Feu de risque", "Vert, orange ou rouge.");
    private static final Passage RISK_LIMIT = glossary("risk-limit", "Limite de risque", "Un plafond réglé.");
    private static final Passage PORTFOLIO_PAGE = new Passage(
            "page:/portfolios/:portfolioId",
            "PAGE",
            "Mon portefeuille",
            "Performance, positions et risque d'un portefeuille.",
            "",
            "La page Mon portefeuille",
            "portfolio:manage");
    private static final Passage GUIDE_PORTFOLIO = new Passage(
            "guide:6",
            "GUIDE",
            "Suivre un portefeuille",
            "Performance compare le portefeuille au S&P 500.",
            "/portfolios",
            "Guide de l'utilisateur, § 6",
            DaliEngine.EVERYONE);
    private static final List<Passage> ALL =
            List.of(BOLLINGER, CALL, PUT, COST_OF_RISK, RISK_LIGHT, RISK_LIMIT, PORTFOLIO_PAGE, GUIDE_PORTFOLIO);

    @Test
    void aTypoOnANamedTermIsForgiven() {
        Answer answer = DaliEngine.answer(Question.alone("c quoi les bandes de bolinger"), ALL, Set.of());

        assertThat(answer.kind()).isEqualTo(Kind.ANSWER);
        assertThat(answer.best()).isEqualTo(BOLLINGER);
        assertThat(DaliEngine.isTypoOf("bolinger", "bollinger")).isTrue();
        assertThat(DaliEngine.isTypoOf("los", "loss")).isFalse();
    }

    @Test
    void aWordThatOnlyResemblesOurTextIsNotCorrectedIntoAnAnswer() {
        Passage lost = glossary("loss", "Perte", "Ce qui est perdu sur une position.");

        Answer answer = DaliEngine.answer(Question.alone("Quelle est la capitale du Pérou ?"), List.of(lost), Set.of());

        assertThat(answer.kind()).isEqualTo(Kind.UNKNOWN);
    }

    @Test
    void aBareAmbiguousWordGetsAClarifyingQuestion() {
        Answer answer = DaliEngine.answer(Question.alone("risque"), ALL, Set.of());

        assertThat(answer.kind()).isEqualTo(Kind.CLARIFY);
        assertThat(answer.options())
                .hasSize(3)
                .allMatch(option -> option.title().contains("risque"));
    }

    @Test
    void thisPageMeansTheOpenPageWhenTheAccountMayOpenIt() {
        Question question = new Question(
                "c'est quoi ce graphique ?", "/portfolios/aaaaaaaa-0000-0000-0000-000000000001", List.of());

        Answer trader = DaliEngine.answer(question, ALL, Set.of("portfolio:manage"));
        Answer visitor = DaliEngine.answer(question, ALL, Set.of());

        assertThat(trader.best()).isEqualTo(PORTFOLIO_PAGE);
        assertThat(trader.related()).contains(GUIDE_PORTFOLIO);
        assertThat(visitor.best()).isNotEqualTo(PORTFOLIO_PAGE);
        assertThat(DaliEngine.matchesPage("page:/portfolios/:portfolioId", "/portfolios/42?onglet=risque"))
                .isTrue();
        assertThat(DaliEngine.matchesPage("page:/portfolios/:portfolioId", "/portfolios"))
                .isFalse();
    }

    @Test
    void aOneWordFollowUpIsReadWithThePreviousQuestion() {
        Question followUp = new Question("et le put ?", "", List.of("c'est quoi une option d'achat ?"));

        Answer answer = DaliEngine.answer(followUp, ALL, Set.of());

        assertThat(answer.best()).isEqualTo(PUT);
    }

    @Test
    void wordsAreComparedWithoutTheirEndings() {
        assertThat(DaliEngine.stemOf("passer")).isEqualTo(DaliEngine.stemOf("passe"));
        assertThat(DaliEngine.stemOf("ordres")).isEqualTo(DaliEngine.stemOf("ordre"));
        assertThat(DaliEngine.stemOf("obligations")).isEqualTo(DaliEngine.stemOf("obligation"));
    }

    @Test
    void anAnswerInAScreenOfAnotherRoleIsNamedNeverShown() {
        Passage users = new Passage(
                "page:/admin/users",
                "PAGE",
                "Utilisateurs et rôles",
                "Comptes, rôles, verrouillage et invitations.",
                "/admin/users",
                "La page Utilisateurs et rôles",
                "user:read");
        List<Passage> passages = List.of(BOLLINGER, users);

        Answer client = DaliEngine.answer(Question.alone("où gérer les utilisateurs et rôles"), passages, Set.of());
        Answer admin =
                DaliEngine.answer(Question.alone("où gérer les utilisateurs et rôles"), passages, Set.of("user:read"));

        assertThat(client.kind()).isEqualTo(Kind.RESTRICTED);
        assertThat(client.best()).isNull();
        assertThat(client.related()).isEmpty();
        assertThat(admin.kind()).isEqualTo(Kind.ANSWER);
        assertThat(admin.best()).isEqualTo(users);
    }

    @Test
    void anEnglishExpressionIsReadBeforeItsWords() {
        assertThat(DaliReading.of("what is the yield curve", false).frenchWords())
                .containsExactly("courbe", "taux");
        assertThat(DaliReading.of("explain the dividend yield", false).frenchWords())
                .containsExactly("rendement", "dividende");
    }
}
