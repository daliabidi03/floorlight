package tn.esprit.floorlight.identity.domain;

import java.util.Optional;
import java.util.UUID;

/** Préférences enregistrées, une ligne par utilisateur. */
public interface UserPreferencesStore {

    Optional<UserPreferences> findById(UUID userId);

    UserPreferences save(UserPreferences preferences);

    void deleteById(UUID userId);
}
