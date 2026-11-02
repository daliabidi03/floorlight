package tn.esprit.floorlight.identity.application;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.SavedView;
import tn.esprit.floorlight.identity.domain.SavedViewScreen;
import tn.esprit.floorlight.identity.domain.SavedViews;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Vues enregistrées des écrans d'administration (refonte 2, ADR-022 D11) : un administrateur nomme
 * l'état d'un écran (filtres, colonnes, tri) pour le retrouver. On n'enregistre que la vue d'un
 * écran que l'on peut consulter ; chacun ne voit et n'efface que les siennes.
 */
@Service
public class SavedViewService {

    public static final int MAX_VIEWS_PER_SCREEN = 20;
    public static final int MAX_NAME_LENGTH = 60;
    /** Même limite que la contrainte de la table (V38) : l'état d'un écran, pas des données. */
    public static final int MAX_STATE_BYTES = 4_000;

    private static final TypeReference<Map<String, Object>> STATE_TYPE = new TypeReference<>() {};

    private final SavedViews views;
    private final JsonMapper jsonMapper;
    private final Clock clock;

    SavedViewService(SavedViews views, JsonMapper jsonMapper, Clock clock) {
        this.views = views;
        this.jsonMapper = jsonMapper;
        this.clock = clock;
    }

    /** Une vue telle que l'écran la relit : son état redevenu un objet. */
    public record StoredView(
            UUID id, SavedViewScreen screen, String name, Map<String, Object> state, Instant createdAt) {}

    @Transactional(readOnly = true)
    public List<StoredView> viewsOf(UUID userId, Set<String> permissions, SavedViewScreen screen) {
        requireAccess(permissions, screen);
        return views.findAll(userId, screen).stream().map(this::stored).toList();
    }

    @Transactional
    public StoredView save(
            UUID userId, Set<String> permissions, SavedViewScreen screen, String name, Map<String, Object> state) {
        requireAccess(permissions, screen);
        String cleanName = name.strip();
        if (cleanName.isEmpty() || cleanName.length() > MAX_NAME_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "SAVED_VIEW_NAME_INVALID",
                    "Donnez à la vue un nom de 1 à " + MAX_NAME_LENGTH + " caractères.");
        }
        String json = jsonMapper.writeValueAsString(state);
        if (json.getBytes(StandardCharsets.UTF_8).length > MAX_STATE_BYTES) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "SAVED_VIEW_TOO_LARGE", "Cette vue est trop grande pour être enregistrée.");
        }
        if (views.isNameTaken(userId, screen, cleanName)) {
            throw new BusinessException(
                    Kind.CONFLICT,
                    "SAVED_VIEW_NAME_TAKEN",
                    "Une de vos vues porte déjà le nom « " + cleanName + " » : choisissez-en un autre.");
        }
        if (views.count(userId, screen) >= MAX_VIEWS_PER_SCREEN) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "SAVED_VIEW_LIMIT",
                    "Vous avez déjà " + MAX_VIEWS_PER_SCREEN + " vues sur cet écran : effacez-en une avant d'en"
                            + " enregistrer une autre.");
        }
        SavedView view = new SavedView(UUID.randomUUID(), userId, screen, cleanName, json, clock.instant());
        views.add(view);
        return stored(view);
    }

    @Transactional
    public void delete(UUID userId, UUID viewId) {
        if (!views.delete(viewId, userId)) {
            throw new BusinessException(Kind.NOT_FOUND, "SAVED_VIEW_NOT_FOUND", "Cette vue n'existe pas ou plus.");
        }
    }

    private static void requireAccess(Set<String> permissions, SavedViewScreen screen) {
        if (!permissions.contains(screen.permission())) {
            throw new BusinessException(
                    Kind.FORBIDDEN, "SAVED_VIEW_SCREEN_FORBIDDEN", "Cet écran n'est pas ouvert à votre compte.");
        }
    }

    private StoredView stored(SavedView view) {
        return new StoredView(
                view.id(),
                view.screen(),
                view.name(),
                jsonMapper.readValue(view.state(), STATE_TYPE),
                view.createdAt());
    }
}
