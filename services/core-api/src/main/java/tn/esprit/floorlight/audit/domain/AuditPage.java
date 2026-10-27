package tn.esprit.floorlight.audit.domain;

import java.util.List;

/** Une page du journal, de la ligne la plus récente à la plus ancienne. */
public record AuditPage(List<AuditEntry> entries, long totalCount) {

    public AuditPage {
        entries = List.copyOf(entries);
    }
}
