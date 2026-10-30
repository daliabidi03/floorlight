package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.util.Optional;

/** Taux du moment vers le dollar : 1 unité de la devise vaut ce nombre de dollars. */
@FunctionalInterface
public interface UsdRates {

    /** Vide si aucune cotation ne relie encore cette devise au dollar. */
    Optional<BigDecimal> toUsd(String currency);
}
