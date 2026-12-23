package tn.esprit.floorlight.challenges.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionDraft;
import tn.esprit.floorlight.challenges.domain.CompetitionEntries;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.CompetitionNotices;
import tn.esprit.floorlight.challenges.domain.CompetitionSnapshots;
import tn.esprit.floorlight.challenges.domain.Competitions;
import tn.esprit.floorlight.challenges.domain.DailySharpe;
import tn.esprit.floorlight.challenges.domain.Leaderboard;
import tn.esprit.floorlight.challenges.domain.Standing;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.portfolio.CompetitionPortfolios;
import tn.esprit.floorlight.portfolio.TradingWindow;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.OrderCounts;

/**
 * Concours de l'Arène (FOR-06, ADR-026) : les écrire et les gérer (formateur), s'y inscrire avec un
 * portefeuille dédié, et lire le classement ajusté au risque.
 */
@Service
public class CompetitionService {

    private static final String COMPETITION_TARGET = "COMPETITION";
    private static final String PORTFOLIO_NAME_PREFIX = "Concours : ";
    private static final String UNKNOWN_NAME = "Participant";
    static final int MAX_ANNOUNCEMENT_LENGTH = 500;

    private final Competitions competitions;
    private final CompetitionEntries entries;
    private final CompetitionSnapshots snapshots;
    private final CompetitionPortfolios portfolios;
    private final UserDirectory users;
    private final CompetitionNotices notices;
    private final OrderCounts orderCounts;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    CompetitionService(
            Competitions competitions,
            CompetitionEntries entries,
            CompetitionSnapshots snapshots,
            CompetitionPortfolios portfolios,
            UserDirectory users,
            CompetitionNotices notices,
            OrderCounts orderCounts,
            ApplicationEventPublisher events,
            Clock clock) {
        this.notices = notices;
        this.orderCounts = orderCounts;
        this.competitions = competitions;
        this.entries = entries;
        this.snapshots = snapshots;
        this.portfolios = portfolios;
        this.users = users;
        this.events = events;
        this.clock = clock;
    }

    /** Les concours visibles : archivés compris pour qui les gère. */
    @Transactional(readOnly = true)
    public List<CompetitionView> list(ArenaUser viewer, boolean canManage) {
        Instant now = clock.instant();
        Map<UUID, Integer> counts = entries.countByCompetition();
        Map<UUID, CompetitionEntry> mine = new HashMap<>();
        entries.findByUser(viewer.id()).forEach(entry -> mine.put(entry.competitionId(), entry));
        List<Competition> all = competitions.findAll(canManage);
        Map<UUID, Instant> published =
                notices.publishedAt(all.stream().map(Competition::id).toList());
        // Un brouillon n'existe que pour qui gère les concours (EXT-156)
        return all.stream()
                .filter(competition -> canManage || published.containsKey(competition.id()))
                // Un concours privé ne se montre qu'à ses participants (EXT-244)
                .filter(competition -> canManage || !competition.isPrivate() || mine.containsKey(competition.id()))
                .map(competition -> new CompetitionView(
                        competition,
                        competition.statusAt(now),
                        counts.getOrDefault(competition.id(), 0),
                        Optional.ofNullable(mine.get(competition.id())),
                        Optional.ofNullable(published.get(competition.id())),
                        List.of()))
                .toList();
    }

    @Transactional(readOnly = true)
    public CompetitionView get(ArenaUser viewer, UUID competitionId, boolean canManage) {
        return viewOf(visible(viewer, competitionId, canManage), viewer.id());
    }

    @Transactional
    public CompetitionView create(ArenaUser author, CompetitionDraft draft) {
        Instant now = clock.instant();
        draft.requireFutureEnd(now);
        Competition competition = new Competition(UUID.randomUUID(), draft, author.id(), now, now, null, null);
        competitions.add(competition);
        audit(author, AuditAction.COMPETITION_CREATED, competition);
        return viewOf(competition, author.id());
    }

    @Transactional
    public CompetitionView update(ArenaUser author, UUID competitionId, CompetitionDraft draft) {
        Competition current = visible(author, competitionId, true);
        Instant now = clock.instant();
        if (!current.isEditableAt(now)) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "COMPETITION_STARTED",
                    "Un concours commencé ne se modifie plus : ses inscrits jouent sur ce qu'ils ont lu.");
        }
        draft.requireFutureEnd(now);
        Competition updated =
                new Competition(current.id(), draft, current.createdBy(), current.createdAt(), now, null, null);
        competitions.update(updated);
        audit(author, AuditAction.COMPETITION_UPDATED, updated);
        return viewOf(updated, author.id());
    }

    @Transactional
    public CompetitionView archive(ArenaUser author, UUID competitionId) {
        Competition current = visible(author, competitionId, true);
        Instant now = clock.instant();
        Competition archived = new Competition(
                current.id(),
                current.draft(),
                current.createdBy(),
                current.createdAt(),
                now,
                current.isArchived() ? current.archivedAt() : now,
                current.finalizedAt(),
                current.joinCode());
        competitions.update(archived);
        audit(author, AuditAction.COMPETITION_ARCHIVED, archived);
        return viewOf(archived, author.id());
    }

    /** Publier un brouillon (EXT-156) : les élèves le voient et peuvent s'y inscrire. */
    @Transactional
    public CompetitionView publish(ArenaUser author, UUID competitionId) {
        Competition competition = visible(author, competitionId, true);
        if (competition.isArchived()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "COMPETITION_ARCHIVED", "Un concours archivé ne se publie plus.");
        }
        notices.publish(competitionId, clock.instant());
        audit(author, AuditAction.COMPETITION_PUBLISHED, competition);
        return viewOf(competition, author.id());
    }

    /** Une annonce du formateur sur un concours publié (EXT-156), lue sur la page du concours. */
    @Transactional
    public CompetitionView announce(ArenaUser author, UUID competitionId, String message) {
        Competition competition = visible(author, competitionId, true);
        if (!notices.publishedAt(List.of(competitionId)).containsKey(competitionId)) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "COMPETITION_DRAFT",
                    "Publiez le concours avant d'y écrire une annonce : personne ne le voit encore.");
        }
        String text = message == null ? "" : message.strip();
        if (text.isEmpty() || text.length() > MAX_ANNOUNCEMENT_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "ANNOUNCEMENT_LENGTH", "Une annonce fait de 1 à 500 caractères.");
        }
        notices.announce(new CompetitionNotices.Announcement(
                UUID.randomUUID(), competitionId, author.id(), text, clock.instant()));
        audit(author, AuditAction.COMPETITION_ANNOUNCED, competition);
        return viewOf(competition, author.id());
    }

    /**
     * S'inscrire (ADR-026 D3) : le portefeuille dédié s'ouvre avec le capital et la devise du
     * concours, tradé seulement pendant le concours ; sa valeur de départ est relevée.
     */
    @Transactional
    public CompetitionView join(ArenaUser player, UUID competitionId) {
        return enter(player, visible(player, competitionId, false));
    }

    /** L'inscription elle-même, une fois le concours trouvé : par sa page ou par son code. */
    CompetitionView enter(ArenaUser player, Competition competition) {
        UUID competitionId = competition.id();
        Instant now = clock.instant();
        if (!competition.isOpenForEntriesAt(now)) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "COMPETITION_CLOSED",
                    "Les inscriptions sont closes : elles ferment quand il reste moins d'un cinquième du concours.");
        }
        if (entries.find(competitionId, player.id()).isPresent()) {
            throw new BusinessException(Kind.CONFLICT, "ALREADY_JOINED", "Vous êtes déjà inscrit à ce concours.");
        }
        CompetitionDraft draft = competition.draft();
        UUID portfolioId = portfolios.open(
                player.id(),
                player.roles(),
                PORTFOLIO_NAME_PREFIX + draft.title(),
                draft.referenceCurrency(),
                draft.initialCapital(),
                new TradingWindow(draft.startsAt(), draft.endsAt()));
        entries.add(new CompetitionEntry(competitionId, player.id(), portfolioId, now, null));
        snapshots.add(portfolioId, now, draft.initialCapital());
        events.publishEvent(new AuditableAction(
                player.id(),
                player.roles(),
                AuditAction.COMPETITION_JOINED,
                COMPETITION_TARGET,
                competitionId.toString(),
                Map.of("portfolioId", portfolioId.toString())));
        return viewOf(competition, player.id());
    }

    /**
     * Le classement (ADR-026 D2) : figé une fois le concours terminé et clos, sinon en direct, sur
     * les relevés et la valeur du moment de chaque portefeuille.
     */
    @Transactional(readOnly = true)
    public LeaderboardView leaderboard(ArenaUser viewer, UUID competitionId, boolean canManage) {
        Competition competition = visible(viewer, competitionId, canManage);
        List<CompetitionEntry> registered = entries.findByCompetition(competitionId);
        Map<UUID, String> names = users.displayNames(
                registered.stream().map(CompetitionEntry::userId).toList());
        CompetitionView view = viewOf(competition, viewer.id());
        List<UUID> portfolioIds =
                registered.stream().map(CompetitionEntry::portfolioId).toList();
        Instant now = clock.instant();
        Instant until = competition.isFinalized() ? competition.draft().endsAt() : now;
        Map<UUID, List<BigDecimal>> daily = snapshots.dailyValuesOf(portfolioIds, until);
        Map<UUID, Long> orders = orderCounts.executedOrders(portfolioIds);
        if (competition.isFinalized()) {
            return new LeaderboardView(
                    view, true, competition.draft().endsAt(), finalStandings(registered, names, viewer, daily, orders));
        }
        Map<UUID, List<BigDecimal>> history = snapshots.valuesOf(portfolioIds, now);
        Map<UUID, BigDecimal> current = portfolios.totalValues(portfolioIds);
        List<Leaderboard.Participant> participants = new ArrayList<>();
        for (CompetitionEntry entry : registered) {
            List<BigDecimal> values = new ArrayList<>(history.getOrDefault(entry.portfolioId(), List.of()));
            Optional.ofNullable(current.get(entry.portfolioId())).ifPresent(values::add);
            participants.add(new Leaderboard.Participant(
                    entry.userId(),
                    entry.joinedAt(),
                    Standing.of(competition.draft().initialCapital(), values)));
        }
        List<StandingView> standings = Leaderboard.rank(participants).stream()
                .map(ranked -> {
                    UUID userId = ranked.participant().userId();
                    UUID portfolioId = portfolioOf(registered, userId);
                    return new StandingView(
                            ranked.rank(),
                            userId,
                            names.getOrDefault(userId, UNKNOWN_NAME),
                            userId.equals(viewer.id()),
                            current.getOrDefault(
                                    portfolioId, competition.draft().initialCapital()),
                            ranked.participant().standing(),
                            DailySharpe.of(daily.getOrDefault(portfolioId, List.of())),
                            orders.getOrDefault(portfolioId, 0L));
                })
                .toList();
        return new LeaderboardView(view, false, now, standings);
    }

    private List<StandingView> finalStandings(
            List<CompetitionEntry> registered,
            Map<UUID, String> names,
            ArenaUser viewer,
            Map<UUID, List<BigDecimal>> daily,
            Map<UUID, Long> orders) {
        return registered.stream()
                .filter(entry -> entry.finalResult().isPresent())
                .sorted(Comparator.comparingInt(
                        entry -> entry.finalResult().orElseThrow().rank()))
                .map(entry -> {
                    CompetitionEntry.FinalStanding result = entry.finalResult().orElseThrow();
                    return new StandingView(
                            result.rank(),
                            entry.userId(),
                            names.getOrDefault(entry.userId(), UNKNOWN_NAME),
                            entry.userId().equals(viewer.id()),
                            result.finalValue(),
                            result.standing(),
                            DailySharpe.of(daily.getOrDefault(entry.portfolioId(), List.of())),
                            orders.getOrDefault(entry.portfolioId(), 0L));
                })
                .toList();
    }

    private static UUID portfolioOf(List<CompetitionEntry> registered, UUID userId) {
        return registered.stream()
                .filter(entry -> entry.userId().equals(userId))
                .findFirst()
                .orElseThrow()
                .portfolioId();
    }

    private CompetitionView viewOf(Competition competition, UUID viewerId) {
        return new CompetitionView(
                competition,
                competition.statusAt(clock.instant()),
                entries.countByCompetition().getOrDefault(competition.id(), 0),
                entries.find(competition.id(), viewerId),
                Optional.ofNullable(
                        notices.publishedAt(List.of(competition.id())).get(competition.id())),
                notices.announcementsOf(competition.id()));
    }

    /**
     * Un concours archivé ou en brouillon n'existe pas pour les élèves (404, EXT-156) ; qui gère les
     * concours le voit encore. Un concours privé n'existe que pour ses participants (EXT-244).
     */
    private Competition visible(ArenaUser viewer, UUID competitionId, boolean canManage) {
        return competitions
                .findById(competitionId)
                .filter(competition -> canManage
                        || !competition.isArchived()
                                && notices.publishedAt(List.of(competitionId)).containsKey(competitionId)
                                && (!competition.isPrivate()
                                        || entries.find(competitionId, viewer.id())
                                                .isPresent()))
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "COMPETITION_NOT_FOUND", "Aucun concours ne porte cet identifiant."));
    }

    void audit(ArenaUser author, AuditAction action, Competition competition) {
        CompetitionDraft draft = competition.draft();
        events.publishEvent(new AuditableAction(
                author.id(),
                author.roles(),
                action,
                COMPETITION_TARGET,
                competition.id().toString(),
                Map.of(
                        "title",
                        draft.title(),
                        "startsAt",
                        draft.startsAt().toString(),
                        "endsAt",
                        draft.endsAt().toString(),
                        "initialCapital",
                        draft.initialCapital().toPlainString() + " " + draft.referenceCurrency())));
    }
}
