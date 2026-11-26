package tn.esprit.floorlight.notifications.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Ce que dit chaque notification, relu phrase par phrase (EXT-53, ADR-052). */
class NotificationTextsTest {

    private static final UUID USER = UUID.fromString("11111111-2222-3333-4444-555555555555");
    private static final UUID PORTFOLIO = UUID.fromString("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    /** Espace fine insécable : le séparateur des milliers du format fr-FR de Java. */
    private static final String THIN = " ";

    @Test
    void anExecutedOrderSaysWhatWasBoughtAndAtWhatAveragePrice() {
        NotificationDraft draft = NotificationTexts.orderExecuted(
                USER, PORTFOLIO, true, new BigDecimal("5"), "AAPL", new BigDecimal("1187.25"), "USD");

        assertThat(draft.type()).isEqualTo(NotificationType.ORDER_EXECUTED);
        assertThat(draft.title()).isEqualTo("Ordre exécuté : achat de 5 AAPL");
        assertThat(draft.body()).isEqualTo("5 AAPL achetés au prix moyen de 1" + THIN + "187,25 USD.");
        assertThat(draft.link()).isEqualTo("/portfolios/" + PORTFOLIO);
    }

    @Test
    void oneUnitBoughtIsSingular() {
        NotificationDraft draft = NotificationTexts.orderExecuted(
                USER, PORTFOLIO, true, BigDecimal.ONE, "GC", new BigDecimal("3615.20"), "USD");

        // « 1 GC acheté », jamais « 1 GC achetés » (EXT-241, V-40)
        assertThat(draft.body()).startsWith("1 GC acheté au prix moyen de ");
    }

    @Test
    void aRejectedOrderGivesItsReasonOrAPlainOne() {
        assertThat(NotificationTexts.orderRejected(
                                USER, PORTFOLIO, false, new BigDecimal("2.5"), "AIR", "Liquidités insuffisantes.")
                        .title())
                .isEqualTo("Ordre rejeté : vente de 2,5 AIR");
        assertThat(NotificationTexts.orderRejected(USER, PORTFOLIO, false, BigDecimal.ONE, "AIR", null)
                        .body())
                .isEqualTo("L'ordre n'a pas pu être exécuté.");
    }

    @Test
    void aStopLossSaysTheSalePartsAtMarketAndAStopOrderSaysItStarts() {
        NotificationDraft protection = NotificationTexts.stopTriggered(
                USER, PORTFOLIO, "STOP_LOSS", false, new BigDecimal("10"), "MSFT", new BigDecimal("401.5"), "USD");
        assertThat(protection.title()).isEqualTo("Stop-loss déclenché sur MSFT");
        assertThat(protection.body()).isEqualTo("Le cours a atteint 401,50 USD : la vente de 10 MSFT part au marché.");

        NotificationDraft stopOrder = NotificationTexts.stopTriggered(
                USER, PORTFOLIO, "STOP", true, new BigDecimal("3"), "MSFT", new BigDecimal("410"), "USD");
        assertThat(stopOrder.title()).isEqualTo("Ordre stop déclenché sur MSFT");
        assertThat(stopOrder.body()).isEqualTo("Le cours a atteint 410,00 USD : l'ordre d'achat de 3 MSFT est lancé.");
    }

    @Test
    void aPriceAlertNamesTheThresholdThePriceAndLinksToTheInstrument() {
        NotificationDraft draft =
                NotificationTexts.priceAlert(USER, "AIR", false, new BigDecimal("150"), new BigDecimal("149.8"), "EUR");

        assertThat(draft.title()).isEqualTo("Alerte de prix : AIR au-dessous de 150,00 EUR");
        assertThat(draft.body()).isEqualTo("Le cours de AIR est à 149,80 EUR. L'alerte est maintenant éteinte.");
        assertThat(draft.link()).isEqualTo("/markets/AIR");
    }

    @Test
    void aFinishedJobIsNamedByItsFamilyAndOnlyLongCalculationsCount() {
        assertThat(JobFamily.of("pairs_backtest")).contains(JobFamily.BACKTEST);
        assertThat(JobFamily.of("stress_test")).contains(JobFamily.STRESS_TEST);
        assertThat(JobFamily.of("agent_training")).contains(JobFamily.TRAINING);
        assertThat(JobFamily.of("title_explanation")).isEmpty();
        assertThat(NotificationTexts.jobFinished(USER, JobFamily.STRESS_TEST, false, "")
                        .title())
                .isEqualTo("Stress test échoué");
        assertThat(NotificationTexts.jobFinished(USER, JobFamily.BACKTEST, true, null)
                        .body())
                .isEqualTo("Le résultat vous attend dans « Mes analyses ».");
    }

    @Test
    void aPassedLevelNamesTheNextOneOrSaysItWasTheLast() {
        assertThat(NotificationTexts.gameLevelPassed(USER, 3, "L'étude de marché", "155", "La bulle de Nuvola")
                        .body())
                .isEqualTo("Score : 155. Le niveau 4, « La bulle de Nuvola », est ouvert.");
        assertThat(NotificationTexts.gameLevelPassed(USER, 20, "La dernière crise", null, null)
                        .body())
                .isEqualTo("C'était le dernier niveau de la Salle des jeux.");
    }

    @Test
    void aCompetitionResultUsesFrenchOrdinals() {
        UUID competition = UUID.randomUUID();
        assertThat(NotificationTexts.competitionResult(USER, competition, "Défi d'automne", 1, 12)
                        .body())
                .isEqualTo("Vous finissez 1er sur 12. Le classement final est figé.");
        assertThat(NotificationTexts.competitionResult(USER, competition, "Défi d'automne", 2, 12)
                        .body())
                .startsWith("Vous finissez 2e sur 12.");
    }

    @Test
    void eachNoticeSaysWhatHappenedInOneLineWithItsObjectAndKeyFigure() {
        // Exemples écrits à la main (EXT-101) : l'objet et le chiffre clé, sans phrase autour
        assertThat(NotificationTexts.orderExecuted(
                                USER, PORTFOLIO, true, new BigDecimal("10"), "KO", new BigDecimal("61.2"), "USD")
                        .summary())
                .isEqualTo("Achat de 10 KO exécuté à 61,20 USD");
        assertThat(NotificationTexts.orderExecuted(USER, PORTFOLIO, false, new BigDecimal("3"), "KO", null, "USD")
                        .summary())
                .isEqualTo("Vente de 3 KO exécutée");
        assertThat(NotificationTexts.orderRejected(USER, PORTFOLIO, true, new BigDecimal("10"), "KO", null)
                        .summary())
                .isEqualTo("Achat de 10 KO rejeté");
        assertThat(NotificationTexts.stopTriggered(
                                USER,
                                PORTFOLIO,
                                "STOP_LOSS",
                                false,
                                new BigDecimal("10"),
                                "KO",
                                new BigDecimal("58"),
                                "USD")
                        .summary())
                .isEqualTo("Stop-loss déclenché sur KO à 58,00 USD");
        assertThat(NotificationTexts.priceAlert(USER, "KO", true, new BigDecimal("60"), new BigDecimal("61.2"), "USD")
                        .summary())
                .isEqualTo("KO au-dessus de 60,00 USD : 61,20 USD");
        assertThat(NotificationTexts.jobFinished(USER, JobFamily.STRESS_TEST, true, null)
                        .summary())
                .isEqualTo("Stress test terminé");
        assertThat(NotificationTexts.gameLevelPassed(USER, 3, "Le krach", "85", null)
                        .summary())
                .isEqualTo("Niveau 3 réussi, score 85");
        assertThat(NotificationTexts.competitionResult(USER, PORTFOLIO, "Coupe d'automne", 2, 12)
                        .summary())
                .isEqualTo("« Coupe d'automne » : 2e sur 12");
        assertThat(NotificationTexts.newLogin(USER, "Firefox sur Windows").summary())
                .isEqualTo("Nouvelle connexion depuis Firefox sur Windows");
    }

    @Test
    void whoIsYouExceptAnAnnouncementWrittenByTheAdministration() {
        assertThat(NotificationTexts.orderRejected(USER, PORTFOLIO, true, BigDecimal.ONE, "KO", null)
                        .subjectName())
                .isNull();
        assertThat(NotificationTexts.announcement(USER, "Maintenance", "Ce soir.")
                        .subjectName())
                .isEqualTo("Administration");
    }

    @Test
    void repetitiveNoticesShareAGroupKeyAndEachLinksToItsExactScreen() {
        NotificationDraft first =
                NotificationTexts.priceAlert(USER, "KO", true, new BigDecimal("60"), new BigDecimal("61"), "USD");
        NotificationDraft second =
                NotificationTexts.priceAlert(USER, "KO", false, new BigDecimal("55"), new BigDecimal("54"), "USD");
        assertThat(first.groupKey()).isEqualTo(second.groupKey()).isEqualTo("PRICE_ALERT:KO");
        assertThat(NotificationTexts.priceAlert(USER, "AAPL", true, BigDecimal.ONE, BigDecimal.TWO, "USD")
                        .groupKey())
                .isNotEqualTo(first.groupKey());
        assertThat(NotificationTexts.jobFinished(USER, JobFamily.STRESS_TEST, true, null)
                        .link())
                .isEqualTo("/my-analyses?type=STRESS_TEST");
        assertThat(NotificationTexts.newLogin(USER, null).link()).isEqualTo("/profile#securite");
    }

    @Test
    void securityNoticesLinkToTheProfile() {
        assertThat(NotificationTexts.newLogin(USER, "Firefox sur Windows").body())
                .isEqualTo("Depuis Firefox sur Windows. Si ce n'est pas vous, changez votre mot de passe.");
        assertThat(NotificationTexts.totpChanged(USER, false).title()).isEqualTo("Double authentification désactivée");
        assertThat(NotificationTexts.totpChanged(USER, true).link()).isEqualTo("/profile#securite");
    }

    @Test
    void aDraftNeverLinksOutsideFloorlightAndIsShortened() {
        assertThatThrownBy(() -> new NotificationDraft(
                        USER, NotificationType.ANNOUNCEMENT, "Titre", "Texte", "https://exemple.test"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() ->
                        new NotificationDraft(USER, NotificationType.ANNOUNCEMENT, "Titre", "Texte", "//exemple.test"))
                .isInstanceOf(IllegalArgumentException.class);
        NotificationDraft longTitle =
                new NotificationDraft(USER, NotificationType.ANNOUNCEMENT, "x".repeat(200), "Texte", null);
        assertThat(longTitle.title())
                .hasSize(NotificationDraft.MAX_TITLE_LENGTH)
                .endsWith("…");
    }

    @Test
    void anAlertIsReachedOnItsSideThresholdIncludedAndOnlyOnce() {
        assertThat(PriceAlertDirection.ABOVE.isReachedBy(new BigDecimal("100"), new BigDecimal("100")))
                .isTrue();
        assertThat(PriceAlertDirection.ABOVE.isReachedBy(new BigDecimal("99.99"), new BigDecimal("100")))
                .isFalse();
        assertThat(PriceAlertDirection.BELOW.isReachedBy(new BigDecimal("99.99"), new BigDecimal("100")))
                .isTrue();
        PriceAlert triggered = new PriceAlert(
                UUID.randomUUID(),
                USER,
                "AAPL",
                PriceAlertDirection.ABOVE,
                new BigDecimal("100"),
                java.time.Instant.EPOCH,
                java.time.Instant.EPOCH,
                new BigDecimal("101"));
        assertThat(triggered.isReachedBy(new BigDecimal("150"))).isFalse();
    }
}
