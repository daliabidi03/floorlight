package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;
import tn.esprit.floorlight.risk.domain.DefaultRiskLimits;
import tn.esprit.floorlight.risk.domain.RiskLight;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;
import tn.esprit.floorlight.risk.domain.RiskPreview;

/** Contrat de la démonstration publique du feu de risque (page d'accueil, ADR-015 D3). */
final class RiskPreviewContracts {

    private RiskPreviewContracts() {}

    record RiskPreviewRequest(
            @Schema(description = "Nombre d'actions de démonstration", example = "200")
            @NotNull
            @DecimalMin("0")
            @DecimalMax("100000")
            BigDecimal quantity,

            @Schema(description = "Prix d'une action, en USD", example = "100")
            @NotNull
            @DecimalMin(value = "0", inclusive = false)
            @DecimalMax("100000")
            BigDecimal price,

            @Schema(description = "Volatilité annuelle, décimale (0.20 = 20 %)", example = "0.20")
            @NotNull
            @DecimalMin("0")
            @DecimalMax("2")
            BigDecimal annualVolatility) {}

    record RiskPreviewResponse(
            @Schema(description = "Capital du portefeuille virtuel", example = "100000")
            String capital,

            @Schema(example = "USD") String currency,

            @Schema(description = "Quantité × prix", example = "20000.00")
            String positionValue,

            @Schema(description = "Part de la position dans le portefeuille", example = "0.200000")
            String positionWeight,

            @Schema(description = "Volatilité d'un jour : annuelle / √252", example = "0.012598816")
            String dailyVolatility,

            @Schema(description = "VaR 95 % à 1 jour, en USD (perte)", example = "414.46")
            String valueAtRisk,

            @Schema(description = "VaR en part du portefeuille", example = "0.004145")
            String varRatio,

            @Schema(description = "De 0 à 100, comme le feu d'un ordre (F-RSK-11)")
            int score,

            RiskLight light,

            @Schema(description = "Les limites les plus sollicitées, en langage simple")
            List<String> reasons,

            @Schema(
                    description =
                            "Seuil de blocage d'une seule position, en part du portefeuille (limite de la plateforme)",
                    example = "0.60")
            String positionBlockingThreshold) {

        private static String platformBlockingThreshold() {
            return DefaultRiskLimits.levelsFor(DefaultRiskLimits.RULES, RiskLimitKind.MAX_POSITION_WEIGHT, "")
                    .blockingThreshold()
                    .orElseThrow()
                    .toPlainString();
        }

        static RiskPreviewResponse from(RiskPreview preview) {
            return new RiskPreviewResponse(
                    RiskPreview.VIRTUAL_CAPITAL.toPlainString(),
                    RiskPreview.CURRENCY,
                    preview.positionValue().toPlainString(),
                    preview.positionWeight().toPlainString(),
                    preview.dailyVolatility().toPlainString(),
                    preview.valueAtRisk().toPlainString(),
                    preview.varRatio().toPlainString(),
                    preview.light().score(),
                    preview.light().light(),
                    preview.light().reasons(),
                    platformBlockingThreshold());
        }
    }
}
