package tn.esprit.floorlight.risk.application;

import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.risk.domain.RiskPreview;
import tn.esprit.floorlight.shared.BusinessException;

/** Feu de risque d'une position imaginaire, pour la page d'accueil (ADR-015 D3) : sans état ni base. */
@Service
public class RiskPreviewService {

    public RiskPreview preview(BigDecimal quantity, BigDecimal price, BigDecimal annualVolatility) {
        if (!RiskPreview.fitsCapital(quantity, price)) {
            throw new BusinessException(
                    BusinessException.Kind.INVALID_REQUEST,
                    "POSITION_EXCEEDS_CAPITAL",
                    "La position dépasse le capital virtuel de 100 000 USD de la démonstration.");
        }
        return RiskPreview.of(quantity, price, annualVolatility);
    }
}
