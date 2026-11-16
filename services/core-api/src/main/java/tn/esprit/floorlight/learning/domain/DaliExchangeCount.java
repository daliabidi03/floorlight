package tn.esprit.floorlight.learning.domain;

import java.util.UUID;

/** Le nombre d'échanges d'une conversation avec Dali (EXT-116), lu sans déchiffrer aucun texte. */
public record DaliExchangeCount(UUID conversationId, long count) {}
