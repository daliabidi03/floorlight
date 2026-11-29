package tn.esprit.floorlight.risk.application;

import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.risk.OpenRiskAlerts;
import tn.esprit.floorlight.risk.domain.RiskAlert;
import tn.esprit.floorlight.risk.domain.RiskAlerts;

@Service
class OpenRiskAlertsService implements OpenRiskAlerts {

    private final RiskAlerts alerts;

    OpenRiskAlertsService(RiskAlerts alerts) {
        this.alerts = alerts;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Long> countByOwner() {
        return alerts.findAllOpen().stream().collect(Collectors.groupingBy(RiskAlert::ownerId, Collectors.counting()));
    }

    @Override
    @Transactional(readOnly = true)
    public long countOpenOf(UUID portfolioId) {
        return alerts.findOpen(portfolioId).size();
    }
}
