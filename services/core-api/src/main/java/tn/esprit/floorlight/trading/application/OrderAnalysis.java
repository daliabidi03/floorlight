package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderResult;

/**
 * Ce qu'il faut pour comprendre un ordre (EXT-76) : l'ordre, sa raison, son résultat, et les
 * entrées et sorties de sa position depuis la dernière réinitialisation (graphique).
 *
 * @param reason la raison écrite par l'auteur, ou celle d'un ordre automatique ; vide sinon
 * @param isReasonWritten vrai si l'auteur l'a écrite, faux si elle vient de la règle qui a passé l'ordre
 * @param lastPrice le dernier prix de l'instrument, s'il est connu
 */
public record OrderAnalysis(
        Order order,
        Optional<String> reason,
        boolean isReasonWritten,
        OrderResult result,
        List<Execution> positionExecutions,
        Optional<BigDecimal> lastPrice) {}
