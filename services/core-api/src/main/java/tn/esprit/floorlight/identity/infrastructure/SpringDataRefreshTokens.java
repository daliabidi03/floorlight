package tn.esprit.floorlight.identity.infrastructure;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import tn.esprit.floorlight.identity.domain.RefreshToken;
import tn.esprit.floorlight.identity.domain.RefreshTokens;

/** Implémentation du port {@link RefreshTokens} par Spring Data JPA. */
public interface SpringDataRefreshTokens extends JpaRepository<RefreshToken, UUID>, RefreshTokens {

    /** {@code SELECT … FOR UPDATE} : deux rafraîchissements du même jeton ne peuvent pas réussir tous les deux. */
    @Override
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<RefreshToken> findByTokenHash(String tokenHash);
}
