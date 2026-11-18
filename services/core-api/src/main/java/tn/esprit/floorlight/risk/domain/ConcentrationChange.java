package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;

/**
 * La part d'un secteur ou d'une zone avant et après un ordre envisagé, mesurée par market-engine
 * (EXT-144, ADR-090) : core-api ne connaît ni le secteur ni la zone d'un instrument.
 *
 * @param key code du secteur ou de la zone, la cible d'une limite
 * @param label son nom, pour la phrase du feu de risque
 */
public record ConcentrationChange(RiskLimitKind kind, String key, String label, BigDecimal before, BigDecimal after) {}
