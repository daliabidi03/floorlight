package tn.esprit.floorlight.demo.domain;

import java.time.LocalDate;
import java.util.UUID;

/** Un ordre d'un client de démonstration encore en attente, et le jour rejoué où il a été passé. */
public record PendingDemoOrder(UUID id, LocalDate placedOn) {}
