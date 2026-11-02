package tn.esprit.floorlight.audit.api;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;
import tn.esprit.floorlight.audit.api.AuditLogContracts.AuditLogEntryResponse;
import tn.esprit.floorlight.shared.CsvDocument;

/**
 * Export CSV du journal (ADR-022 D11) : les colonnes de l'écran, les dates en UTC au format ISO 8601,
 * et les deux empreintes de chaque ligne, pour vérifier la chaîne hors de la plateforme.
 */
final class AuditLogCsv {

    private static final List<String> HEADERS = List.of(
            "N°",
            "Date (UTC)",
            "Action",
            "Acteur",
            "Rôles de l'acteur",
            "Cible",
            "Détails",
            "Corrélation",
            "Empreinte précédente",
            "Empreinte");

    private AuditLogCsv() {}

    static String of(List<AuditLogEntryResponse> entries) {
        CsvDocument document = new CsvDocument(HEADERS);
        for (AuditLogEntryResponse entry : entries) {
            document.line(Arrays.asList(
                    String.valueOf(entry.id()),
                    entry.occurredAt().toString(),
                    entry.actionLabel(),
                    entry.actorId() == null ? "Visiteur anonyme" : entry.actorDisplayName(),
                    String.join(", ", entry.actorRoles()),
                    targetOf(entry),
                    entry.details().entrySet().stream()
                            .map(detail -> detail.getKey() + " : " + detail.getValue())
                            .collect(Collectors.joining(" · ")),
                    entry.correlationId(),
                    entry.previousHash(),
                    entry.hash()));
        }
        return document.text();
    }

    private static String targetOf(AuditLogEntryResponse entry) {
        if (entry.targetType() == null) {
            return null;
        }
        return entry.targetDisplayName() != null
                ? entry.targetDisplayName()
                : (entry.targetType() + " " + (entry.targetId() == null ? "" : entry.targetId())).strip();
    }
}
