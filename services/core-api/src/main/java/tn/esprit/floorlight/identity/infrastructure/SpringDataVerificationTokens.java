package tn.esprit.floorlight.identity.infrastructure;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.identity.domain.VerificationToken;
import tn.esprit.floorlight.identity.domain.VerificationTokens;

/** Implémentation du port {@link VerificationTokens} par Spring Data JPA. */
public interface SpringDataVerificationTokens extends JpaRepository<VerificationToken, UUID>, VerificationTokens {}
