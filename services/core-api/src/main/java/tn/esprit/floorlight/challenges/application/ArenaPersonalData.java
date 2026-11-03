package tn.esprit.floorlight.challenges.application;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.domain.ChallengeCompletions;
import tn.esprit.floorlight.challenges.domain.CompetitionEntries;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.Competitions;
import tn.esprit.floorlight.shared.PersonalDataSection;

/**
 * Section « arène » de l'export des données personnelles (SEC-05, ADR-026 D7) : inscriptions aux
 * concours, avec le classement final, et défis réussis.
 */
@Component
class ArenaPersonalData implements PersonalDataSection {

    private final CompetitionEntries entries;
    private final Competitions competitions;
    private final ChallengeCompletions completions;

    ArenaPersonalData(CompetitionEntries entries, Competitions competitions, ChallengeCompletions completions) {
        this.entries = entries;
        this.competitions = competitions;
        this.completions = completions;
    }

    @Override
    public String name() {
        return "arene";
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportFor(UUID userId) {
        Map<String, Object> section = new LinkedHashMap<>();
        section.put(
                "competitionEntries",
                entries.findByUser(userId).stream().map(this::export).toList());
        section.put(
                "challengesCompleted",
                completions.findByUser(userId).entrySet().stream()
                        .map(completion -> Map.of(
                                "challenge", completion.getKey().name(),
                                "badge", completion.getKey().badgeName(),
                                "achievedAt", completion.getValue().toString()))
                        .toList());
        return section;
    }

    private Map<String, Object> export(CompetitionEntry entry) {
        Map<String, Object> exported = new LinkedHashMap<>();
        exported.put(
                "competition",
                competitions
                        .findById(entry.competitionId())
                        .map(competition -> competition.draft().title())
                        .orElse(entry.competitionId().toString()));
        exported.put("portfolioId", entry.portfolioId().toString());
        exported.put("joinedAt", entry.joinedAt().toString());
        entry.finalResult().ifPresent(result -> {
            exported.put("finalRank", result.rank());
            exported.put("finalScore", result.standing().score());
            exported.put("finalValue", result.finalValue().toPlainString());
        });
        return exported;
    }
}
