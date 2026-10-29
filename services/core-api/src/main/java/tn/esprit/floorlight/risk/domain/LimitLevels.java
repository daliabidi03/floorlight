package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;
import java.util.Optional;

/**
 * Les seuils d'une limite pour une cible (RSK-01, RSK-03, ADR-012 D21) : un seuil d'avertissement,
 * qui prévient sans bloquer, et un seuil de blocage, qui refuse l'ordre qui l'aggraverait ; l'un,
 * l'autre ou les deux. Quand les deux existent, l'avertissement est plus bas (LimitRuleChecks).
 */
public record LimitLevels(RiskLimitKind kind, Optional<LimitRule> warning, Optional<LimitRule> blocking) {

    /** Score d'une part au seuil d'avertissement, puis au seuil de blocage (F-RSK-11). */
    static final BigDecimal SCORE_AT_WARNING = new BigDecimal("60");

    static final BigDecimal SCORE_AT_BLOCKING = new BigDecimal("100");

    /** Sans seuil de blocage, le score s'arrête juste avant le rouge : un avertissement ne bloque jamais. */
    static final BigDecimal MAX_SCORE_WITHOUT_BLOCKING = new BigDecimal("99");

    private static final int SCALE = 6;

    public LimitLevels {
        Objects.requireNonNull(kind, "kind");
        Objects.requireNonNull(warning, "warning");
        Objects.requireNonNull(blocking, "blocking");
        if (warning.isEmpty() && blocking.isEmpty()) {
            throw new IllegalArgumentException("une limite a au moins un seuil");
        }
    }

    public Optional<BigDecimal> warningThreshold() {
        return warning.map(LimitRule::threshold);
    }

    public Optional<BigDecimal> blockingThreshold() {
        return blocking.map(LimitRule::threshold);
    }

    /** Le seuil le plus haut que la part franchit (strictement au-delà), blocage d'abord. */
    public Optional<LimitRule> exceededBy(BigDecimal share) {
        return blocking.filter(rule -> share.compareTo(rule.threshold()) > 0)
                .or(() -> warning.filter(rule -> share.compareTo(rule.threshold()) > 0));
    }

    public LimitLevel levelOf(BigDecimal share) {
        return exceededBy(share)
                .map(rule -> rule.severity() == LimitSeverity.BLOCK ? LimitLevel.BLOCKING : LimitLevel.WARNING)
                .orElse(LimitLevel.BELOW);
    }

    /**
     * Score de 0 à 100 d'une part (F-RSK-11) : une ligne brisée qui vaut 0 sans exposition, 60 au
     * seuil d'avertissement et 100 au seuil de blocage. Sans avertissement, 100 au blocage en ligne
     * droite (orange dès 60 % du seuil) ; sans blocage, même pente qu'avant l'avertissement, jamais
     * plus de 99.
     */
    public BigDecimal score(BigDecimal share) {
        if (warning.isPresent() && blocking.isPresent()) {
            BigDecimal warningAt = warning.get().threshold();
            BigDecimal blockingAt = blocking.get().threshold();
            if (share.compareTo(warningAt) <= 0) {
                return proportion(share, warningAt, SCORE_AT_WARNING);
            }
            BigDecimal beyondWarning = proportion(
                    share.subtract(warningAt),
                    blockingAt.subtract(warningAt),
                    SCORE_AT_BLOCKING.subtract(SCORE_AT_WARNING));
            return SCORE_AT_WARNING.add(beyondWarning).min(SCORE_AT_BLOCKING);
        }
        if (blocking.isPresent()) {
            return proportion(share, blocking.get().threshold(), SCORE_AT_BLOCKING)
                    .min(SCORE_AT_BLOCKING);
        }
        return proportion(share, warning.orElseThrow().threshold(), SCORE_AT_WARNING)
                .min(MAX_SCORE_WITHOUT_BLOCKING);
    }

    /** Points × part / seuil. */
    private static BigDecimal proportion(BigDecimal share, BigDecimal threshold, BigDecimal points) {
        return share.multiply(points).divide(threshold, SCALE, RoundingMode.HALF_EVEN);
    }
}
