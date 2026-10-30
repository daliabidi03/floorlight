package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;

/** Un instrument sur la période : exécutions et montant échangé dans sa devise de cotation. */
public record InstrumentActivity(String symbol, String currency, long executions, BigDecimal notional) {}
