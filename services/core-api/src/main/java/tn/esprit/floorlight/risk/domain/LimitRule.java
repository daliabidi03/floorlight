package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.Objects;
import java.util.Optional;

/**
 * Une limite de risque.
 *
 * @param target instrument, classe d'actifs ou devise visés ; vide : tous (la règle générale)
 * @param threshold part maximale de la valeur du portefeuille : 0,40 = 40 %
 */
public record LimitRule(RiskLimitKind kind, Optional<String> target, BigDecimal threshold, LimitSeverity severity) {

    public LimitRule {
        Objects.requireNonNull(kind, "kind");
        Objects.requireNonNull(target, "target");
        Objects.requireNonNull(threshold, "threshold");
        Objects.requireNonNull(severity, "severity");
    }

    public static LimitRule general(RiskLimitKind kind, String threshold, LimitSeverity severity) {
        return new LimitRule(kind, Optional.empty(), new BigDecimal(threshold), severity);
    }

    public boolean isGeneral() {
        return target.isEmpty();
    }
}
