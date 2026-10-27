package tn.esprit.floorlight.audit.application;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.audit.domain.AuditEntries;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** Section « journalAudit » de l'export des données personnelles : les actions faites par l'utilisateur. */
@Component
class AuditPersonalData implements PersonalDataSection {

    private final AuditEntries entries;

    AuditPersonalData(AuditEntries entries) {
        this.entries = entries;
    }

    @Override
    public String name() {
        return "journalAudit";
    }

    @Override
    public Object exportFor(UUID userId) {
        List<Map<String, Object>> actions = entries.findByActor(userId).stream()
                .map(entry -> {
                    Map<String, Object> line = new LinkedHashMap<>();
                    line.put("occurredAt", entry.occurredAt().toString());
                    line.put("action", entry.action());
                    line.put("label", AuditAction.valueOf(entry.action()).label());
                    line.put("details", entry.details());
                    return line;
                })
                .toList();
        return actions;
    }
}
