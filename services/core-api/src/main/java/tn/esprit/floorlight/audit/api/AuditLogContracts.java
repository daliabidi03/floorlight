package tn.esprit.floorlight.audit.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import tn.esprit.floorlight.audit.domain.AuditChainVerifier;
import tn.esprit.floorlight.audit.domain.AuditEntry;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/** Réponses de l'écran « Journal d'audit » (SEC-07, EXT-07). */
public final class AuditLogContracts {

    private AuditLogContracts() {}

    public record AuditLogEntryResponse(
            long id,
            Instant occurredAt,

            @Schema(
                    types = {"string", "null"},
                    format = "uuid")
            UUID actorId,

            @Schema(types = {"string", "null"}) String actorDisplayName,
            List<String> actorRoles,
            String action,
            String actionLabel,
            @Schema(types = {"string", "null"}) String targetType,
            @Schema(types = {"string", "null"}) String targetId,
            @Schema(types = {"string", "null"}) String targetDisplayName,
            Map<String, String> details,
            @Schema(types = {"string", "null"}) String correlationId,
            String previousHash,
            String hash) {

        static AuditLogEntryResponse from(AuditEntry entry, Map<UUID, String> displayNames) {
            String targetDisplayName =
                    AuditableAction.USER_TARGET.equals(entry.targetType()) && entry.targetId() != null
                            ? displayNames.get(UUID.fromString(entry.targetId()))
                            : null;
            return new AuditLogEntryResponse(
                    entry.id(),
                    entry.occurredAt(),
                    entry.actorId(),
                    entry.actorId() == null ? null : displayNames.get(entry.actorId()),
                    entry.actorRoles().isEmpty()
                            ? List.of()
                            : Arrays.asList(entry.actorRoles().split(",")),
                    entry.action(),
                    labelOf(entry.action()),
                    entry.targetType(),
                    entry.targetId(),
                    targetDisplayName,
                    entry.details(),
                    entry.correlationId(),
                    entry.previousHash(),
                    entry.hash());
        }

        private static String labelOf(String action) {
            return Arrays.stream(AuditAction.values())
                    .filter(candidate -> candidate.name().equals(action))
                    .map(AuditAction::label)
                    .findFirst()
                    .orElse(action);
        }
    }

    public record AuditLogPageResponse(List<AuditLogEntryResponse> items, int page, int size, long totalCount) {}

    public record AuditActionResponse(String code, String label) {}

    /** Résultat de la vérification d'intégrité, expliqué en français. */
    public record AuditVerificationResponse(
            boolean isIntact,
            long checkedCount,
            String lastHash,

            @Schema(
                    types = {"integer", "null"},
                    format = "int64")
            Long firstBrokenEntryId,

            @Schema(types = {"string", "null"}) String problem,
            String explanation,
            Instant verifiedAt) {

        static AuditVerificationResponse from(AuditChainVerifier.Result result, Instant verifiedAt) {
            String explanation = result.isIntact()
                    ? "Les " + result.checkedCount() + " lignes du journal sont intactes : aucune n'a été modifiée,"
                            + " supprimée ou insérée."
                    : "Ligne n° " + result.firstBrokenEntryId() + " : "
                            + result.problem().explanation();
            return new AuditVerificationResponse(
                    result.isIntact(),
                    result.checkedCount(),
                    result.lastHash(),
                    result.firstBrokenEntryId(),
                    result.problem() == null ? null : result.problem().name(),
                    explanation,
                    verifiedAt);
        }
    }
}
