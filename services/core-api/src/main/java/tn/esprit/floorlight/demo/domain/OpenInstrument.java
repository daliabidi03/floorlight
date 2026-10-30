package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;

/** Un instrument en séance à l'instant rejoué, et son dernier prix rejoué. */
public record OpenInstrument(DemoInstrument instrument, BigDecimal price) {}
