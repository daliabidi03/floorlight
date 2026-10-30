package tn.esprit.floorlight.admin.domain;

/** Alertes de risque ouvertes sur la période, pour une sorte de limite (ADM-11, RSK-04). */
public record AlertCount(String kind, long opened) {}
