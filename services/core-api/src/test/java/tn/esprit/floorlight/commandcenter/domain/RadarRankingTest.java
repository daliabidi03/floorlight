package tn.esprit.floorlight.commandcenter.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.MoveFacts;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.NewsFacts;
import tn.esprit.floorlight.commandcenter.domain.TriggerProximity.NearTrigger;
import tn.esprit.floorlight.commandcenter.domain.TriggerProximity.Trigger;

/** L'importance d'un événement du Radar et le choix des cinq montrés (F-DSH-01), calculés à la main. */
class RadarRankingTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 27);

    private static RadarEvent move(String symbol, double change, Double relativeVolume, boolean isHeld) {
        return RadarEvent.move(
                symbol, isHeld, new MoveFacts(symbol, TODAY, change, Optional.ofNullable(relativeVolume)));
    }

    private static RadarEvent agenda(String title, LocalDate day) {
        return RadarEvent.agenda(
                new MarketPulse.AgendaEvent("ECB_CALENDAR", "EA", "CENTRAL_BANK", title, day, Optional.empty(), false),
                TODAY);
    }

    @Test
    void aMoveWeighsItsSizeItsVolumeAndWhetherItIsHeld() {
        // 40 + 2 × 11,49 points (arrondi à 23) + 10 pour 3 fois le volume habituel
        assertThat(move("HPQ", 0.1149, 3.0, false).importance()).isEqualTo(73);
        // 40 + 2 × 0,8 (arrondi à 2) + 10 pour une position détenue, sans volume publié
        assertThat(move("KO", -0.008, null, true).importance()).isEqualTo(52);
        // La taille compte 30 au plus
        assertThat(move("XYZ", 0.40, 1.0, false).importance()).isEqualTo(70);
    }

    @Test
    void aTriggerAtThreePercentIsStillARiskAboveEveryMove() {
        NearTrigger near = new NearTrigger(
                "AAPL",
                Trigger.STOP_LOSS,
                Optional.empty(),
                Optional.empty(),
                new BigDecimal("294.71"),
                new BigDecimal("301.04"),
                0.021);
        // 100 - 2,1 points × 10 = 79
        assertThat(RadarEvent.nearTrigger(near, "USD").importance()).isEqualTo(79);
        assertThat(RadarRanking.riskImportance(0.03)).isEqualTo(70);
        assertThat(RadarRanking.riskImportance(0.0)).isEqualTo(100);
    }

    @Test
    void anAgendaEventIsWorthMoreWhenItComesSoon() {
        assertThat(agenda("Demain", TODAY.plusDays(1)).importance()).isEqualTo(40);
        assertThat(agenda("Dans 5 jours", TODAY.plusDays(5)).importance()).isEqualTo(35);
        assertThat(agenda("Dans 13 jours", TODAY.plusDays(13)).importance()).isEqualTo(30);
    }

    @Test
    void aTonedNewsOnAHeldAssetCountsMoreThanANeutralOne() {
        NewsFacts positive = new NewsFacts(
                "Titre", "Yahoo Finance", Instant.parse("2026-11-27T12:00:00Z"), "positive", Optional.empty());
        NewsFacts neutral = new NewsFacts(
                "Titre", "Yahoo Finance", Instant.parse("2026-11-27T12:00:00Z"), "neutral", Optional.empty());

        assertThat(RadarEvent.news("KO", positive).importance()).isEqualTo(55);
        assertThat(RadarEvent.news("KO", neutral).importance()).isEqualTo(45);
    }

    @Test
    void keepsFiveEventsTwoOfAKindAtMostWhileOtherKindsWait() {
        List<RadarEvent> candidates = List.of(
                move("A", 0.15, 3.0, false), // 80
                move("B", 0.14, 3.0, false), // 78
                move("C", 0.13, 3.0, false), // 76 : troisième variation, mise de côté
                RadarEvent.riskAlerts(2), // 85
                agenda("Demain", TODAY.plusDays(1)), // 40
                agenda("Plus tard", TODAY.plusDays(13))); // 30

        List<RadarEvent> chosen = RadarRanking.chosen(candidates);

        assertThat(chosen).extracting(RadarEvent::subject).containsExactly("PORTFOLIO", "A", "B", "EA", "EA");
    }

    @Test
    void theSetAsideEventsFillTheRadarWhenNothingElseWaits() {
        List<RadarEvent> chosen = RadarRanking.chosen(
                List.of(move("A", 0.15, 3.0, false), move("B", 0.14, 3.0, false), move("C", 0.13, 3.0, false)));

        assertThat(chosen).extracting(RadarEvent::subject).containsExactly("A", "B", "C");
    }

    @Test
    void anEqualImportanceIsBrokenByKindThenSubject() {
        // Deux variations détenues de 0 % : 40 + 0 + 10 = 50 chacune
        RadarEvent first = move("Z", 0.0, null, true);
        RadarEvent second = move("A", 0.0, null, true);

        assertThat(RadarRanking.chosen(List.of(first, second)))
                .extracting(RadarEvent::subject)
                .containsExactly("A", "Z");
    }
}
