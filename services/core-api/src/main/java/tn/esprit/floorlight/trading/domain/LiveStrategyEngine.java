package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

/** Ce que market-engine fait pour une stratégie en direct (port ; EXT-16, ADR-040 D6). */
public interface LiveStrategyEngine {

    /** Vide si ce backtest ou cette stratégie n'existent pas pour ce propriétaire. */
    Optional<BacktestedStrategy> backtested(UUID ownerId, UUID backtestId, String strategyKey);

    LiveAnswer decide(String symbol, String rules, LiveLedger ledger);

    /** Le backtest de la même période ; vide tant qu'aucune séance n'est close depuis le début. */
    Optional<SamePeriodBacktest> replay(String symbol, String rules, LocalDate firstDay, BigDecimal capital);

    record BacktestedStrategy(String name, String symbol, String currency, String rules) {}

    /**
     * @param closeDay la dernière séance close : celle sur laquelle la décision porte
     * @param action {@code BUY}, {@code SELL} ou {@code HOLD}
     * @param reason « acheté parce que… »
     * @param quantity la quantité à échanger
     */
    record LiveAnswer(
            LocalDate closeDay,
            BigDecimal closePrice,
            String action,
            String reason,
            BigDecimal quantity,
            boolean isSessionOpen) {}

    record SamePeriodBacktest(
            LocalDate lastDay, BigDecimal lastClose, BigDecimal finalValue, double totalReturn, int tradeCount) {}

    /** market-engine ne répond pas : la stratégie décidera au prochain passage. */
    final class LiveEngineUnavailable extends RuntimeException {

        private static final long serialVersionUID = 1L;

        public LiveEngineUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
