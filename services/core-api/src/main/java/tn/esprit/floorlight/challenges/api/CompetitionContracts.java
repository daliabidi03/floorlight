package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.challenges.application.CompetitionView;
import tn.esprit.floorlight.challenges.application.LeaderboardView;
import tn.esprit.floorlight.challenges.application.StandingView;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionDraft;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.CompetitionRules;
import tn.esprit.floorlight.challenges.domain.CompetitionStatus;

/** Les contrats REST des concours de l'Arène (FOR-06, ADR-026). */
final class CompetitionContracts {

    /** Un montant positif, 3 décimales au plus (le millime du dinar), comme à l'ouverture d'un portefeuille. */
    private static final String AMOUNT_PATTERN = "^\\d{1,10}(\\.\\d{1,3})?$";

    private CompetitionContracts() {}

    record CompetitionRequest(
            @NotBlank @Size(max = CompetitionRules.MAX_TITLE_LENGTH)
            String title,

            @NotBlank @Size(max = CompetitionRules.MAX_DESCRIPTION_LENGTH)
            String description,

            @NotBlank @Size(max = CompetitionRules.MAX_RULES_LENGTH)
            String rules,

            @NotNull Instant startsAt,
            @NotNull Instant endsAt,

            @Schema(description = "Capital de chaque portefeuille dédié, de 100 à 1 000 000 000", example = "100000")
            @NotNull
            @Pattern(regexp = AMOUNT_PATTERN, message = "un montant positif, 3 décimales au plus")
            String initialCapital,

            @Schema(allowableValues = {"USD", "EUR", "GBP", "JPY", "CHF", "TND"})
            @NotBlank
            @Pattern(regexp = "USD|EUR|GBP|JPY|CHF|TND")
            String referenceCurrency) {

        CompetitionDraft toDraft() {
            return new CompetitionDraft(
                    title, description, rules, startsAt, endsAt, new BigDecimal(initialCapital), referenceCurrency);
        }
    }

    record PrivateCompetitionRequest(
            @NotBlank @Size(max = CompetitionRules.MAX_TITLE_LENGTH)
            String title,

            @Schema(description = "Durée en jours, à partir de maintenant : 7, 14 ou 30", example = "7") @NotNull
            Integer days,

            @Schema(description = "Capital de chaque portefeuille dédié", example = "100000")
            @NotNull
            @Pattern(regexp = AMOUNT_PATTERN, message = "un montant positif, 3 décimales au plus")
            String initialCapital,

            @Schema(allowableValues = {"USD", "EUR", "GBP", "JPY", "CHF", "TND"})
            @NotBlank
            @Pattern(regexp = "USD|EUR|GBP|JPY|CHF|TND")
            String referenceCurrency) {}

    record JoinByCodeRequest(
            @Schema(description = "Le code reçu de l'auteur du concours", example = "K7QM2XWP")
            @NotBlank
            @Size(max = 20)
            String code) {}

    record MyEntryResponse(
            @Schema(description = "Le portefeuille dédié, à trader pendant le concours")
            UUID portfolioId,

            Instant joinedAt,

            @Schema(
                    description = "Rang final, une fois le concours clos",
                    types = {"integer", "null"})
            Integer finalRank) {

        static MyEntryResponse of(CompetitionEntry entry) {
            return new MyEntryResponse(
                    entry.portfolioId(),
                    entry.joinedAt(),
                    entry.finalResult()
                            .map(CompetitionEntry.FinalStanding::rank)
                            .orElse(null));
        }
    }

    record CompetitionResponse(
            UUID id,
            String title,
            String description,
            String rules,
            Instant startsAt,
            Instant endsAt,
            @Schema(example = "100000") String initialCapital,

            @Schema(allowableValues = {"USD", "EUR", "GBP", "JPY", "CHF", "TND"})
            String referenceCurrency,

            CompetitionStatus status,
            int participantCount,
            boolean isArchived,

            @Schema(description = "Classement final figé") boolean isFinalized,

            @Schema(description = "Encore modifiable : le concours n'a pas commencé")
            boolean isEditable,

            @Schema(
                    description = "Mon inscription, ou null",
                    types = {"object", "null"})
            MyEntryResponse myEntry,

            @Schema(description = "Faux : brouillon, que seul qui gère les concours voit (EXT-156)")
            boolean isPublished,

            @Schema(description = "Les inscriptions ferment à ce moment : le dernier cinquième du concours")
            Instant entriesCloseAt,

            @Schema(description = "On peut s'y inscrire maintenant (horloge du serveur)")
            boolean isOpenForEntries,

            @Schema(description = "Les annonces du formateur, la plus récente d'abord ; vide dans une liste")
            List<CompetitionAnnouncementResponse> announcements,

            @Schema(description = "Concours privé entre amis : on y entre avec son code (EXT-244)")
            boolean isPrivate,

            @Schema(
                    description = "Le code à partager, pour ses participants ; null pour un concours public",
                    types = {"string", "null"})
            String joinCode) {

        static CompetitionResponse of(CompetitionView view, Instant now) {
            Competition competition = view.competition();
            CompetitionDraft draft = competition.draft();
            return new CompetitionResponse(
                    competition.id(),
                    draft.title(),
                    draft.description(),
                    draft.rules(),
                    draft.startsAt(),
                    draft.endsAt(),
                    draft.initialCapital().toPlainString(),
                    draft.referenceCurrency(),
                    view.status(),
                    view.participantCount(),
                    competition.isArchived(),
                    competition.isFinalized(),
                    competition.isEditableAt(now),
                    view.myEntry().map(MyEntryResponse::of).orElse(null),
                    view.publishedAt().isPresent(),
                    competition.entriesCloseAt(),
                    view.publishedAt().isPresent() && competition.isOpenForEntriesAt(now),
                    view.announcements().stream()
                            .map(item -> new CompetitionAnnouncementResponse(item.message(), item.createdAt()))
                            .toList(),
                    competition.isPrivate(),
                    view.myEntry().isPresent() ? competition.joinCode() : null);
        }
    }

    record CompetitionAnnouncementResponse(String message, Instant createdAt) {}

    record CompetitionAnnouncementRequest(
            @NotBlank @Size(max = 500) String message) {}

    record StandingResponse(
            int rank,
            @Schema(description = "Pseudonyme du compte") String displayName,
            @Schema(description = "Ma ligne") boolean isMe,

            @Schema(description = "Valeur du portefeuille, du moment ou finale", example = "104250.00")
            String totalValue,

            @Schema(description = "Rendement depuis le départ (0,0425 = +4,25 %)")
            double totalReturn,

            @Schema(description = "Drawdown maximal, positif (0,03 = 3 %)")
            double maxDrawdown,

            @Schema(description = "Score ajusté au risque : rendement − ½ × drawdown (F-ARN-01)")
            double score,

            @Schema(
                    description = "Sharpe annualisé sur les rendements quotidiens (F-ARN-03) ; null avant cinq jours",
                    types = {"number", "null"})
            Double sharpeRatio,

            @Schema(description = "Ordres au moins en partie exécutés pendant le concours")
            long orderCount) {

        static StandingResponse of(StandingView view) {
            return new StandingResponse(
                    view.rank(),
                    view.displayName(),
                    view.isMe(),
                    view.totalValue().toPlainString(),
                    view.standing().totalReturn(),
                    view.standing().maxDrawdown(),
                    view.standing().score(),
                    view.sharpeRatio().isPresent() ? view.sharpeRatio().getAsDouble() : null,
                    view.orderCount());
        }
    }

    record LeaderboardResponse(
            CompetitionResponse competition,

            @Schema(description = "Classement final figé ; sinon en direct")
            boolean isFinal,

            @Schema(description = "Instant des valeurs du classement")
            Instant asOf,

            List<StandingResponse> standings) {

        static LeaderboardResponse of(LeaderboardView view, Instant now) {
            return new LeaderboardResponse(
                    CompetitionResponse.of(view.competition(), now),
                    view.isFinal(),
                    view.asOf(),
                    view.standings().stream().map(StandingResponse::of).toList());
        }
    }
}
