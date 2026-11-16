package tn.esprit.floorlight.learning.infrastructure;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tn.esprit.floorlight.learning.domain.DaliExchange;
import tn.esprit.floorlight.learning.domain.DaliExchangeCount;
import tn.esprit.floorlight.learning.domain.DaliExchanges;

/** Implémentation du port {@link DaliExchanges} par Spring Data JPA. */
public interface SpringDataDaliExchanges extends JpaRepository<DaliExchange, DaliExchange.Key>, DaliExchanges {

    @Override
    @Query("SELECT new tn.esprit.floorlight.learning.domain.DaliExchangeCount(e.conversationId, COUNT(e))"
            + " FROM DaliExchange e WHERE e.conversationId IN :conversationIds GROUP BY e.conversationId")
    List<DaliExchangeCount> countsOf(Collection<UUID> conversationIds);
}
