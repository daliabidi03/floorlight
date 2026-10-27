package tn.esprit.floorlight.identity.application;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.RefreshTokens;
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

    IdentityPersonalData(UserAccounts accounts, UserPreferencesStore preferencesStore, RefreshTokens refreshTokens) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.refreshTokens = refreshTokens;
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
        preferencesStore
                .findById(userId)
                .ifPresent(preferences -> account.put(
                        "preferences",
                        Map.of(
                                "theme", preferences.theme().name(),
                                "interfaceMode", preferences.interfaceMode().name(),
                                "isColorblindPalette", preferences.isColorblindPalette(),
                                "referenceCurrency",
                                        preferences.referenceCurrency().name(),
                                "timezone", preferences.timezone())));
        List<Map<String, String>> sessions = refreshTokens.findByUserId(userId).stream()
                .map(token -> Map.of(
                        "createdAt",
                        token.createdAt().toString(),
                        "expiresAt",
                        token.expiresAt().toString()))
                .toList();
        account.put("sessions", sessions);
        return account;
    }
}
