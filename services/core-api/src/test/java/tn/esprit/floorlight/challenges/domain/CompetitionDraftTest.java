package tn.esprit.floorlight.challenges.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.BusinessException;

/** Bornes d'un concours et ce que le temps en fait (ADR-026 D3, D4). */
class CompetitionDraftTest {

    private static final Instant START = Instant.parse("2026-11-10T08:00:00Z");
    private static final Instant END = Instant.parse("2026-11-24T17:00:00Z");

    private static CompetitionDraft draft(Instant startsAt, Instant endsAt, String capital, String currency) {
        return new CompetitionDraft(
                "Concours de novembre",
                "Deux semaines pour faire fructifier 100 000 USD.",
                "Toutes les classes d'actifs ; classement ajusté au risque.",
                startsAt,
                endsAt,
                new BigDecimal(capital),
                currency);
    }

    @Test
    void boundsAreExplained() {
        assertThatThrownBy(() -> draft(END, START, "100000", "USD"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("commence avant de finir");
        assertThatThrownBy(() -> draft(START, START.plus(Duration.ofMinutes(30)), "100000", "USD"))
                .hasMessageContaining("d'une heure à un an");
        assertThatThrownBy(() -> draft(START, END, "50", "USD")).hasMessageContaining("100 à 1 000 000 000");
        assertThatThrownBy(() -> draft(START, END, "100000", "BTC")).hasMessageContaining("Devise");
        assertThatThrownBy(() -> new CompetitionDraft(" ", "d", "r", START, END, new BigDecimal("1000"), "USD"))
                .hasMessageContaining("Le titre");
    }

    @Test
    void datesAreKeptToTheSecond() {
        // L'horloge de Linux donne des nanosecondes, PostgreSQL arrondit à la microseconde : sans
        // cette règle, la date relue n'était plus celle écrite (CI rouge du 03/11/2026)
        CompetitionDraft draft = draft(START.plusNanos(167_389_645), END.plusNanos(999_999_999), "100000", "USD");

        assertThat(draft.startsAt()).isEqualTo(START);
        assertThat(draft.endsAt()).isEqualTo(END);
    }

    @Test
    void aCompetitionMovesFromUpcomingToRunningToFinished() {
        Competition competition = new Competition(
                UUID.randomUUID(), draft(START, END, "100000", "USD"), UUID.randomUUID(), START, START, null, null);

        assertThat(competition.statusAt(START.minusSeconds(1))).isEqualTo(CompetitionStatus.UPCOMING);
        assertThat(competition.statusAt(START)).isEqualTo(CompetitionStatus.RUNNING);
        assertThat(competition.statusAt(END)).isEqualTo(CompetitionStatus.FINISHED);
        // Modifiable avant le début seulement ; inscriptions jusqu'au dernier cinquième (EXT-156)
        assertThat(competition.isEditableAt(START.minusSeconds(1))).isTrue();
        assertThat(competition.isEditableAt(START)).isFalse();
        long fifth = java.time.Duration.between(START, END).toSeconds() / 5;
        assertThat(competition.entriesCloseAt()).isEqualTo(END.minusSeconds(fifth));
        assertThat(competition.isOpenForEntriesAt(competition.entriesCloseAt().minusSeconds(1)))
                .isTrue();
        assertThat(competition.isOpenForEntriesAt(competition.entriesCloseAt())).isFalse();
    }

    @Test
    void aNewCompetitionEndsInTheFuture() {
        CompetitionDraft past = draft(START, END, "100000", "EUR");
        assertThatThrownBy(() -> past.requireFutureEnd(END)).hasMessageContaining("déjà passée");
    }
}
