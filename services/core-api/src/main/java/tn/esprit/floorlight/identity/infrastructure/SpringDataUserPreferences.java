package tn.esprit.floorlight.identity.infrastructure;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;

/** Implémentation du port {@link UserPreferencesStore} par Spring Data JPA. */
public interface SpringDataUserPreferences extends JpaRepository<UserPreferences, UUID>, UserPreferencesStore {}
