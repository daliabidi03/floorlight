package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Préférences d'affichage enregistrées dans le profil (NFR-04, EXT-08, CLAUDE.md §3). */
@Entity
@Table(name = "user_preferences")
public class UserPreferences {

    public static final String DEFAULT_TIMEZONE = "Africa/Tunis";

    public enum Theme {
        DARK,
        LIGHT
    }

    public enum InterfaceMode {
        DISCOVERY,
        PRO
    }

    public enum ReferenceCurrency {
        USD,
        EUR,
        TND
    }

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Enumerated(EnumType.STRING)
    private Theme theme;

    @Enumerated(EnumType.STRING)
    @Column(name = "interface_mode")
    private InterfaceMode interfaceMode;

    @Column(name = "is_colorblind_palette")
    private boolean isColorblindPalette;

    @Enumerated(EnumType.STRING)
    @Column(name = "reference_currency")
    private ReferenceCurrency referenceCurrency;

    private String timezone;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /** Réservé à JPA. */
    protected UserPreferences() {}

    /** Valeurs par défaut : thème sombre, Mode Découverte, palette standard, USD, heure de Tunis. */
    public static UserPreferences defaultsFor(UUID userId, Instant now) {
        UserPreferences preferences = new UserPreferences();
        preferences.userId = userId;
        preferences.update(Theme.DARK, InterfaceMode.DISCOVERY, false, ReferenceCurrency.USD, DEFAULT_TIMEZONE, now);
        return preferences;
    }

    public void update(
            Theme newTheme,
            InterfaceMode newInterfaceMode,
            boolean newIsColorblindPalette,
            ReferenceCurrency newReferenceCurrency,
            String newTimezone,
            Instant now) {
        theme = newTheme;
        interfaceMode = newInterfaceMode;
        isColorblindPalette = newIsColorblindPalette;
        referenceCurrency = newReferenceCurrency;
        timezone = requireKnownTimezone(newTimezone);
        updatedAt = now;
    }

    private static String requireKnownTimezone(String timezone) {
        try {
            return ZoneId.of(timezone).getId();
        } catch (DateTimeException exception) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "TIMEZONE_INVALID", "Fuseau horaire inconnu : " + timezone + ".");
        }
    }

    public UUID userId() {
        return userId;
    }

    public Theme theme() {
        return theme;
    }

    public InterfaceMode interfaceMode() {
        return interfaceMode;
    }

    public boolean isColorblindPalette() {
        return isColorblindPalette;
    }

    public ReferenceCurrency referenceCurrency() {
        return referenceCurrency;
    }

    public String timezone() {
        return timezone;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
