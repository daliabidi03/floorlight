package tn.esprit.floorlight.notifications.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Les alertes de prix de chaque compte. */
public interface PriceAlerts {

    void insert(PriceAlert alert);

    /** Les alertes d'un compte : celles qui attendent, puis les dernières déclenchées. */
    List<PriceAlert> of(UUID userId);

    List<PriceAlert> allActive();

    long countActive(UUID userId);

    /** Une seule fois : faux si l'alerte était déjà déclenchée ou retirée. */
    boolean markTriggered(UUID alertId, BigDecimal price, Instant now);

    /** Faux si l'alerte n'est pas à ce compte. */
    boolean delete(UUID userId, UUID alertId);

    void deleteAllOf(UUID userId);
}
