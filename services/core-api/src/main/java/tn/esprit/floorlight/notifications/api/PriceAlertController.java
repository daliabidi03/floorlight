package tn.esprit.floorlight.notifications.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.notifications.api.NotificationContracts.PriceAlertRequest;
import tn.esprit.floorlight.notifications.api.NotificationContracts.PriceAlertResponse;
import tn.esprit.floorlight.notifications.application.PriceAlertService;

/** Mes alertes de prix (EXT-53, ADR-052 D4) : se déclenchent une fois, puis s'éteignent. */
@RestController
@RequestMapping("/api/v1/me/price-alerts")
@Tag(name = "Notifications")
public class PriceAlertController {

    private final PriceAlertService alerts;

    public PriceAlertController(PriceAlertService alerts) {
        this.alerts = alerts;
    }

    @GetMapping
    @Operation(
            operationId = "listMyPriceAlerts",
            summary = "Mes alertes : celles qui attendent, puis les dernières déclenchées")
    public List<PriceAlertResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return alerts.of(Actors.idOf(jwt)).stream().map(PriceAlertResponse::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            operationId = "createPriceAlert",
            summary = "M'alerter quand le cours passe au-dessus ou au-dessous d'un seuil (refusé s'il y est déjà)")
    public PriceAlertResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PriceAlertRequest request) {
        return PriceAlertResponse.of(alerts.create(
                Actors.of(jwt),
                request.symbol().strip().toUpperCase(Locale.ROOT),
                request.direction(),
                request.threshold()));
    }

    @DeleteMapping("/{alertId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "deletePriceAlert", summary = "Retirer une alerte de prix")
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID alertId) {
        alerts.delete(Actors.of(jwt), alertId);
    }
}
