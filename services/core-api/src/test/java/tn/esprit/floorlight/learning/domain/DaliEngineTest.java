package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliEngine.Question;

/** Le moteur de Dali (EXT-84) : il cite la source, dit quand il ne sait pas, ne conseille jamais. */
class DaliEngineTest {

    private static final Passage SHARPE = passage(
            "glossary:sharpe-ratio",
            "GLOSSARY",
            "Ratio de Sharpe",
            "Le rendement obtenu par unité de risque pris.",
            DaliEngine.EVERYONE);
    private static final Passage CANDLES = passage(
            "formula:F-SCN-05",
            "FORMULA",
            "F-SCN-05 — Les chandeliers d'une partie",
            "Chaque bougie est calculée : elle s'ouvre sur la clôture précédente ; un pont brownien dessine le plus haut.",
            DaliEngine.EVERYONE);
    private static final Passage USERS = passage(
            "page:/admin/users",
            "PAGE",
            "Utilisateurs et rôles",
            "Les utilisateurs : comptes collaborateurs et clients, rôles et permissions.",
            "user:read");
    private static final List<Passage> ALL = List.of(SHARPE, CANDLES, USERS);

    private static Passage passage(String id, String kind, String title, String text, String audience) {
        return new Passage(id, kind, title, text, "", "source de " + id, audience);
    }

    @Test
    void howToBuyAnswersWithTheStepsAndTheLinkToTheTerminalNeverWithADefinition() {
        Passage steps = new Passage(
                DaliEngine.ORDER_STEPS_ID, "GUIDE", "Passer un ordre", "1. Choisissez…", "/trade", "", "order:place");
        Passage stock = passage("glossary:stock", "GLOSSARY", "Action", "Une part d'une société.", "ALL");
        List<Passage> passages = List.of(stock, steps);

        DaliEngine.Answer trader =
                DaliEngine.answer(DaliEngine.Question.alone("Kifech nechri action ?"), passages, Set.of("order:place"));
        DaliEngine.Answer other =
                DaliEngine.answer(DaliEngine.Question.alone("Kifech nechri action ?"), passages, Set.of());

        assertThat(trader.best()).isEqualTo(steps);
        assertThat(other.kind()).isEqualTo(DaliEngine.Kind.RESTRICTED);
    }

    @Test
    void itAnswersWithThePassageWhoseTitleMatchesAndCitesIt() {
        DaliEngine.Answer answer = DaliEngine.answer(Question.alone("C'est quoi le ratio de Sharpe ?"), ALL, Set.of());

        assertThat(answer.kind()).isEqualTo(Kind.ANSWER);
        assertThat(answer.best()).isEqualTo(SHARPE);
        assertThat(answer.best().source()).isEqualTo("source de glossary:sharpe-ratio");
    }

    @Test
    void aDefinitionQuestionIsAnsweredByTheGlossaryBeforeATechnicalSheet() {
        Passage term = passage("glossary:var", "GLOSSARY", "Value at Risk (VaR)", "La perte rarement dépassée.", "ALL");
        Passage sheet = passage("formula:F-RSK-02", "FORMULA", "F-RSK-02 — VaR historique", "Les rendements.", "ALL");

        assertThat(DaliEngine.answer(Question.alone("C'est quoi la VaR ?"), List.of(sheet, term), Set.of())
                        .best())
                .isEqualTo(term);
    }

    @Test
    void pluralsAndAccentsStillFindThePassage() {
        DaliEngine.Answer answer =
                DaliEngine.answer(Question.alone("Comment sont calculés les chandeliers ?"), ALL, Set.of());

        assertThat(answer.best()).isEqualTo(CANDLES);
    }

    @Test
    void itSaysWhenItDoesNotKnow() {
        assertThat(DaliEngine.answer(Question.alone("Quelle est la météo à Tunis ?"), ALL, Set.of())
                        .kind())
                .isEqualTo(Kind.UNKNOWN);
    }

    @Test
    void aWordUnknownToEveryContentMeansTheQuestionIsOutsideTheSite() {
        // « capitale » ressemble à « capital », mais « Pérou » n'est nulle part
        Passage capital = passage("glossary:initial-capital", "GLOSSARY", "Capital de départ", "Le montant.", "ALL");

        assertThat(DaliEngine.answer(Question.alone("Quelle est la capitale du Pérou ?"), List.of(capital), Set.of())
                        .kind())
                .isEqualTo(Kind.UNKNOWN);
    }

    @Test
    void itNeverGivesInvestmentAdvice() {
        for (String question :
                List.of("Dois-je acheter Coca-Cola ?", "Quelle action acheter ?", "Vous me conseillez d'investir ?")) {
            assertThat(DaliEngine.answer(Question.alone(question), ALL, Set.of())
                            .kind())
                    .as(question)
                    .isEqualTo(Kind.NO_ADVICE);
        }
    }

    @Test
    void anAdministrationPageStaysClosedToAClient() {
        DaliEngine.Answer client =
                DaliEngine.answer(Question.alone("Les utilisateurs et leurs rôles"), ALL, Set.of("market:read"));
        DaliEngine.Answer admin =
                DaliEngine.answer(Question.alone("Les utilisateurs et leurs rôles"), ALL, Set.of("user:read"));

        // Le client apprend que l'écran est réservé (ADR-076), jamais ce qu'il contient
        assertThat(client.kind()).isEqualTo(Kind.RESTRICTED);
        assertThat(client.best()).isNull();
        assertThat(client.related()).isEmpty();
        assertThat(admin.best()).isEqualTo(USERS);
    }

    @Test
    void aScreenOpenToSeveralPermissionsIsReadableWithAnyOneOfThem() {
        Passage arena = passage(
                "page:/arena", "PAGE", "Arène", "Les concours et les défis.", "arena:compete|competition:manage");

        assertThat(arena.isReadableWith(Set.of("arena:compete"))).isTrue();
        assertThat(arena.isReadableWith(Set.of("competition:manage"))).isTrue();
        assertThat(arena.isReadableWith(Set.of("stress_test:run", "actuarial:use")))
                .isFalse();
        assertThat(arena.isReadableWith(Set.of())).isFalse();
        assertThat(SHARPE.isReadableWith(Set.of())).isTrue();
    }

    @Test
    void aTraderNeverReceivesTheStressTestingScreen() {
        Passage stress = passage(
                "page:/stress-testing",
                "PAGE",
                "Stress testing",
                "Le stress testing des banques conventionnelles et islamiques.",
                "stress_test:run");
        Set<String> trader = Set.of("market:read", "order:place", "portfolio:manage", "academy:learn");

        DaliEngine.Answer answer = DaliEngine.answer(
                Question.alone("Où lancer un stress testing des banques ?"), List.of(SHARPE, stress), trader);

        assertThat(answer.best()).isNotEqualTo(stress);
        assertThat(answer.related()).doesNotContain(stress);
    }
}
