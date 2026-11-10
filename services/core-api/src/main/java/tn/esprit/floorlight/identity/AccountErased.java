package tn.esprit.floorlight.identity;

import java.util.UUID;

/**
 * Un compte vient d'être effacé (SEC-05) : les autres modules retirent ce qu'ils gardaient pour lui.
 * Publié dans la transaction de l'effacement ; écouté dans la même transaction.
 */
public record AccountErased(UUID userId) {}
