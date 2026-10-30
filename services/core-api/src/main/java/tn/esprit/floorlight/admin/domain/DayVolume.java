package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Exécutions et montant échangé une journée (UTC), dans une devise de cotation (ADM-11). */
public record DayVolume(LocalDate day, String currency, long executions, BigDecimal notional) {}
