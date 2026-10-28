package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.util.Optional;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.trading.domain.SimulationOutcome;

/**
 * Estimation d'un ordre avant de l'envoyer : ce que le modèle exécuterait maintenant, converti
 * dans la devise du portefeuille. Rien n'est enregistré.
 *
 * @param settlement montant converti (positif) ; vide si l'ordre attendrait
 * @param fee frais convertis ; vides si l'ordre attendrait
 * @param cashAfter liquidités après l'ordre, s'il s'exécutait maintenant
 */
public record OrderPreview(
        SimulationOutcome outcome,
        String referenceCurrency,
        BigDecimal cash,
        ExchangeRate rate,
        Optional<BigDecimal> settlement,
        Optional<BigDecimal> fee,
        Optional<BigDecimal> cashAfter) {}
