package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Concours enregistrés (port du domaine, réalisé en SQL). */
public interface Competitions {

    void add(Competition competition);

    void update(Competition competition);

    Optional<Competition> findById(UUID id);

    /** Le concours privé qui porte ce code d'invitation (EXT-244). */
    Optional<Competition> findByJoinCode(String joinCode);

    /** Concours privés de cet auteur, ni terminés ni archivés. */
    int countOpenPrivateBy(UUID authorId, Instant now);

    /** Tous les concours, du plus récent au plus ancien début ; archivés compris si demandé. */
    List<Competition> findAll(boolean includeArchived);

    /** Concours en cours à cet instant, non archivés : leurs portefeuilles sont relevés. */
    List<Competition> findRunning(Instant now);

    /** Concours terminés dont le classement final n'est pas encore figé. */
    List<Competition> findEndedNotFinalized(Instant now);

    void markFinalized(UUID id, Instant at);
}
