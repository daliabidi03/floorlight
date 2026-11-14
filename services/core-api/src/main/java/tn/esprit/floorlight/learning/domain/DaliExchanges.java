package tn.esprit.floorlight.learning.domain;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Les échanges des conversations avec Dali (port du domaine, réalisé par Spring Data JPA). */
public interface DaliExchanges {

    /** Au-delà, une nouvelle conversation commence : une conversation se relit en entier. */
    int MAX_PER_CONVERSATION = 100;

    DaliExchange save(DaliExchange exchange);

    /** Les échanges d'une conversation, dans l'ordre. */
    List<DaliExchange> findByConversationIdOrderByPosition(UUID conversationId);

    long countByConversationId(UUID conversationId);

    /** Le nombre d'échanges de chaque conversation demandée. */
    List<DaliExchangeCount> countsOf(Collection<UUID> conversationIds);

    long count();
}
