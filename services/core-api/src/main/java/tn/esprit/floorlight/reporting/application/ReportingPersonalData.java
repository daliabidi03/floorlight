package tn.esprit.floorlight.reporting.application;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.reporting.domain.WeeklyReports;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** Section « rapports » de l'export des données personnelles (SEC-05). */
@Component
class ReportingPersonalData implements PersonalDataSection {

    private final WeeklyReports reports;

    ReportingPersonalData(WeeklyReports reports) {
        this.reports = reports;
    }

    @Override
    public String name() {
        return "rapportsHebdomadaires";
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportFor(UUID userId) {
        List<Map<String, String>> exported = reports.findByOwner(userId).stream()
                .map(report -> Map.of(
                        "portfolioName", report.portfolioName(),
                        "firstDay", report.firstDay().toString(),
                        "lastDay", report.lastDay().toString(),
                        "content", report.content()))
                .toList();
        return exported;
    }
}
