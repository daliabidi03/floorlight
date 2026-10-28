package tn.esprit.floorlight.risk.application;

import java.util.List;
import tn.esprit.floorlight.risk.domain.LimitRule;

/**
 * Les limites d'un portefeuille : celles réglées par son propriétaire, et celles qui s'appliquent
 * (complétées par les limites de la plateforme).
 */
public record PortfolioLimits(String referenceCurrency, List<LimitRule> own, List<LimitRule> effective) {

    public PortfolioLimits {
        own = List.copyOf(own);
        effective = List.copyOf(effective);
    }

    public boolean isPlatformDefault(LimitRule rule) {
        return !own.contains(rule);
    }
}
