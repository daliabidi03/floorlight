package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Ce qu'une alerte dit au client (RSK-04), chiffres à la française. */
class RiskAlertTextTest {

    private static final Instant NOW = Instant.parse("2026-10-28T14:00:00Z");

    private static RiskAlert alert(
            RiskLimitKind kind, String subject, String threshold, LimitSeverity severity, String share) {
        LimitRule rule = new LimitRule(kind, Optional.ofNullable(subject), new BigDecimal(threshold), severity);
        return RiskAlert.open(
                UUID.randomUUID(),
                UUID.randomUUID(),
                new LimitBreach(rule, Optional.ofNullable(subject), new BigDecimal(share)),
                AlertCause.MARKET_MOVE,
                NOW);
    }

    private static String normalized(String text) {
        return text.replace('\u202f', ' ');
    }

    @Test
    void aBlockingPositionLimitSaysPurchasesAreRefused() {
        RiskAlert alert = alert(RiskLimitKind.MAX_POSITION_WEIGHT, "AAPL", "0.40", LimitSeverity.BLOCK, "0.452000");

        assertThat(normalized(RiskAlertText.message(alert)))
                .isEqualTo("AAPL : 45,2 % du portefeuille, au-delà de la limite de 40 % (bloquante).");
        assertThat(RiskAlertText.advice(alert))
                .contains(
                        "Tant qu'elle dépasse, tout achat de AAPL est refusé ; vendez-en une partie, ou relevez la limite.");
    }

    @Test
    void classCurrencyAndVarAreNamedPlainly() {
        assertThat(normalized(RiskAlertText.message(
                        alert(RiskLimitKind.MAX_ASSET_CLASS_WEIGHT, "EQUITY", "0.80", LimitSeverity.WARN, "0.85"))))
                .isEqualTo("Actions : 85,0 % du portefeuille, au-delà de la limite de 80 % (alerte).");
        assertThat(normalized(RiskAlertText.message(
                        alert(RiskLimitKind.MAX_CURRENCY_WEIGHT, "EUR", "0.60", LimitSeverity.WARN, "0.65"))))
                .isEqualTo("Exposition en EUR : 65,0 % du portefeuille, au-delà de la limite de 60 % (alerte).");
        RiskAlert var = alert(RiskLimitKind.MAX_DAILY_VAR, null, "0.0250", LimitSeverity.WARN, "0.0312");
        assertThat(normalized(RiskAlertText.message(var)))
                .isEqualTo("VaR 95 % à 1 jour : 3,12 % de la valeur, au-delà de la limite de 2,5 % (alerte).");
        assertThat(RiskAlertText.advice(var))
                .contains("Réduisez les positions les plus volatiles, ou relevez la limite.");
    }

    @Test
    void aClosedAlertKeepsItsLastMeasureAndHasNoAdvice() {
        RiskAlert alert = alert(RiskLimitKind.MAX_POSITION_WEIGHT, "KO", "0.40", LimitSeverity.WARN, "0.41");
        alert.resolve(NOW);

        assertThat(normalized(RiskAlertText.message(alert)))
                .isEqualTo("KO : 41,0 % du portefeuille, au-delà de la limite de 40 % (alerte)."
                        + " Depuis, la limite est de nouveau respectée.");
        assertThat(RiskAlertText.advice(alert)).isEmpty();
    }
}
