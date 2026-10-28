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
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Préférences enregistrées dans le profil (NFR-04, CLAUDE.md §3) : thème, devise de référence,
 * fuseau horaire. Un thème vide signifie « pas encore choisi » : l'interface suit alors la
 * préférence du système de l'utilisateur.
 */
@Entity
@Table(name = "user_preferences")
public class UserPreferences {

    public static final String DEFAULT_TIMEZONE = "Africa/Tunis";

    public enum Theme {
        DARK,
        LIGHT
    }

    /** Les six devises de référence des portefeuilles (ADR-012 D2) : celle du profil est proposée par défaut. */
    public enum ReferenceCurrency {
        USD,
        EUR,
        GBP,
        JPY,
        CHF,
        TND
    }

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Enumerated(EnumType.STRING)
    private Theme theme;

    @Enumerated(EnumType.STRING)
    @Column(name = "reference_currency")
    private ReferenceCurrency referenceCurrency;

    private String timezone;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /** Réservé à JPA. */
    protected UserPreferences() {}

    /** Valeurs par défaut : thème du système, USD, heure de Tunis. */
    public static UserPreferences defaultsFor(UUID userId, Instant now) {
        UserPreferences preferences = new UserPreferences();
        preferences.userId = userId;
        preferences.update(null, ReferenceCurrency.USD, DEFAULT_TIMEZONE, now);
        return preferences;
    }

    /** {@code newTheme} vide : l'interface suivra la préférence du système. */
    public void update(Theme newTheme, ReferenceCurrency newReferenceCurrency, String newTimezone, Instant now) {
        theme = newTheme;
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

    /** Thème choisi ; vide s'il n'a jamais été choisi (préférence du système). */
    public Optional<Theme> theme() {
        return Optional.ofNullable(theme);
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
