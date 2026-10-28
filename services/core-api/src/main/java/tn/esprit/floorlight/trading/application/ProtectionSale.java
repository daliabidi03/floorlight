package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.util.UUID;

/** Une vente lancée par une protection : celle-ci est marquée déclenchée avec la vente, d'un bloc. */
record ProtectionSale(UUID protectionId, BigDecimal triggerPrice) {}
