package tn.esprit.floorlight.demo.domain;

import java.time.Instant;

/** L'horloge du processus de rejeu : la plateforme y lit l'heure rejouée (ADR-017). */
public interface ReplayTime {

    void moveTo(Instant instant);
}
