package tn.esprit.floorlight.challenges.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionDraft;
import tn.esprit.floorlight.challenges.domain.CompetitionNotices;
import tn.esprit.floorlight.challenges.domain.CompetitionRules;
import tn.esprit.floorlight.challenges.domain.Competitions;
import tn.esprit.floorlight.challenges.domain.JoinCode;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Concours privés entre amis (EXT-244, ADR-112) : tout compte qui concourt en ouvre un, y entre
 * aussitôt et partage son code ; seuls ceux qui ont le code s'inscrivent. Portefeuille dédié,
 * relevés et classement sont ceux de tous les concours.
 */
@Service
public class PrivateCompetitionService {

    private static final String DESCRIPTION = "Concours privé, ouvert par un participant à ceux qui ont son code.";
    private static final String RULES =
            "Même capital virtuel pour tous, toutes les classes d'actifs, classement ajusté au risque.";

    private final Competitions competitions;
    private final CompetitionNotices notices;
    private final CompetitionService arena;
    private final Clock clock;

    PrivateCompetitionService(
            Competitions competitions, CompetitionNotices notices, CompetitionService arena, Clock clock) {
        this.competitions = competitions;
        this.notices = notices;
        this.arena = arena;
        this.clock = clock;
    }

    /** Ouvrir un concours privé : il commence tout de suite, et son auteur y est déjà inscrit. */
    @Transactional
    public CompetitionView open(ArenaUser author, String title, int days, BigDecimal capital, String currency) {
        Instant now = clock.instant();
        if (!CompetitionRules.PRIVATE_DURATIONS_DAYS.contains(days)) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "COMPETITION_DURATION_INVALID", "Un concours privé dure 7, 14 ou 30 jours.");
        }
        if (competitions.countOpenPrivateBy(author.id(), now) >= CompetitionRules.MAX_OPEN_PRIVATE) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "TOO_MANY_PRIVATE_COMPETITIONS",
                    "Vous avez déjà 3 concours privés en cours : attendez la fin de l'un d'eux.");
        }
        CompetitionDraft draft = new CompetitionDraft(
                title, DESCRIPTION, RULES, now, now.plus(Duration.ofDays(days)), capital, currency);
        Competition competition =
                new Competition(UUID.randomUUID(), draft, author.id(), now, now, null, null, JoinCode.random());
        competitions.add(competition);
        notices.publish(competition.id(), now);
        arena.audit(author, AuditAction.COMPETITION_CREATED, competition);
        return arena.enter(author, competition);
    }

    /** Rejoindre avec le code reçu : majuscules, espaces et tirets n'y changent rien. */
    @Transactional
    public CompetitionView joinWith(ArenaUser player, String typedCode) {
        Competition competition = competitions
                .findByJoinCode(JoinCode.normalize(typedCode))
                .filter(found -> !found.isArchived())
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "COMPETITION_CODE_UNKNOWN",
                        "Aucun concours ne porte ce code : vérifiez-le auprès de qui vous l'a donné."));
        return arena.enter(player, competition);
    }
}
