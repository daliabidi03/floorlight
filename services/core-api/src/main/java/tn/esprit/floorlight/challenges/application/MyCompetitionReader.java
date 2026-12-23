package tn.esprit.floorlight.challenges.application;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.challenges.MyCompetitions;
import tn.esprit.floorlight.challenges.domain.CompetitionStatus;

/** Le concours en cours d'un apprenant et son rang, lus comme l'Arène les montre (EXT-243, B.5). */
@Component
class MyCompetitionReader implements MyCompetitions {

    private final CompetitionService competitions;

    MyCompetitionReader(CompetitionService competitions) {
        this.competitions = competitions;
    }

    @Override
    public Optional<CompetitionStanding> currentOf(UUID userId, Set<String> roles) {
        ArenaUser viewer = new ArenaUser(userId, roles);
        List<CompetitionView> entered = competitions.list(viewer, false).stream()
                .filter(view ->
                        !view.competition().isArchived() && view.myEntry().isPresent())
                .toList();
        Optional<CompetitionView> chosen =
                firstWith(entered, CompetitionStatus.RUNNING).or(() -> firstWith(entered, CompetitionStatus.UPCOMING));
        return chosen.map(view -> standingOf(viewer, view));
    }

    private static Optional<CompetitionView> firstWith(List<CompetitionView> views, CompetitionStatus status) {
        return views.stream()
                .filter(view -> view.status() == status)
                .min(Comparator.comparing(view -> view.competition().draft().endsAt()));
    }

    private CompetitionStanding standingOf(ArenaUser viewer, CompetitionView view) {
        Optional<StandingView> mine = view.status() == CompetitionStatus.RUNNING
                ? competitions.leaderboard(viewer, view.competition().id(), false).standings().stream()
                        .filter(StandingView::isMe)
                        .findFirst()
                : Optional.empty();
        return new CompetitionStanding(
                view.competition().id(),
                view.competition().draft().title(),
                view.status().name(),
                view.competition().draft().startsAt(),
                view.competition().draft().endsAt(),
                mine.map(standing -> OptionalInt.of(standing.rank())).orElse(OptionalInt.empty()),
                view.participantCount(),
                mine.map(standing -> standing.standing().totalReturn()),
                mine.map(standing -> standing.standing().maxDrawdown()),
                mine.map(standing -> standing.standing().score()));
    }
}
