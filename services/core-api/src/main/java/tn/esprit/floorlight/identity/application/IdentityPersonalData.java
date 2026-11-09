package tn.esprit.floorlight.identity.application;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.ExternalIdentities;
import tn.esprit.floorlight.identity.domain.RefreshTokens;
import tn.esprit.floorlight.identity.domain.SavedViews;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** Section « compte » de l'export des données personnelles (SEC-05). Jamais de mot de passe ni de secret. */
@Component
class IdentityPersonalData implements PersonalDataSection {

    private final UserAccounts accounts;
    private final UserPreferencesStore preferencesStore;
    private final RefreshTokens refreshTokens;
    private final SavedViews savedViews;
    private final ExternalIdentities externalIdentities;

    IdentityPersonalData(
            UserAccounts accounts,
            UserPreferencesStore preferencesStore,
            RefreshTokens refreshTokens,
            SavedViews savedViews,
            ExternalIdentities externalIdentities) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.refreshTokens = refreshTokens;
        this.savedViews = savedViews;
        this.externalIdentities = externalIdentities;
    }

    @Override
    public String name() {
        return "compte";
    }

    @Override
    public Object exportFor(UUID userId) {
        UserAccount user = accounts.findById(userId).orElseThrow(IdentityErrors::userNotFound);
        Map<String, Object> account = new LinkedHashMap<>();
        account.put("id", user.id().toString());
        account.put("email", user.email().orElse(null));
        account.put("displayName", user.displayName());
        account.put("accountType", user.accountType().name());
        account.put("status", user.status().name());
        account.put("roles", user.roleCodes().stream().sorted().toList());
        account.put("isTotpEnabled", user.isTotpEnabled());
        account.put("createdAt", user.createdAt().toString());
        account.put("lastLoginAt", user.lastLoginAt().map(Object::toString).orElse(null));
        preferencesStore.findById(userId).ifPresent(preferences -> {
            Map<String, Object> saved = new LinkedHashMap<>();
            saved.put("theme", preferences.theme().map(Enum::name).orElse(null));
            saved.put("referenceCurrency", preferences.referenceCurrency().name());
            saved.put("timezone", preferences.timezone());
            account.put("preferences", saved);
        });
        List<Map<String, String>> sessions = refreshTokens.findByUserId(userId).stream()
                .map(token -> Map.of(
                        "createdAt",
                        token.createdAt().toString(),
                        "expiresAt",
                        token.expiresAt().toString()))
                .toList();
        account.put("sessions", sessions);
        // Comptes reliés (EXT-50) : le fournisseur et l'adresse masquée, jamais l'identifiant du fournisseur
        account.put(
                "linkedAccounts",
                externalIdentities.findAllOf(userId).stream()
                        .map(link -> Map.of(
                                "provider", link.provider().label(),
                                "email", link.emailHint(),
                                "status", link.status().name(),
                                "createdAt", link.createdAt().toString()))
                        .toList());
        List<Map<String, String>> views = savedViews.findAllOf(userId).stream()
                .map(view -> Map.of(
                        "screen", view.screen().name(),
                        "name", view.name(),
                        "state", view.state(),
                        "createdAt", view.createdAt().toString()))
                .toList();
        account.put("savedViews", views);
        return account;
    }
}
