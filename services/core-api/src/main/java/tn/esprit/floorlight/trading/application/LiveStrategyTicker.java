package tn.esprit.floorlight.trading.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.trading.domain.LiveStrategies;
import tn.esprit.floorlight.trading.domain.LiveStrategy;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.LiveEngineUnavailable;

/** Chaque minute, chaque stratégie en direct regarde s'il y a une nouvelle clôture à décider. */
@Component
public class LiveStrategyTicker {

    private static final Logger LOGGER = LoggerFactory.getLogger(LiveStrategyTicker.class);

    private final LiveStrategies strategies;
    private final LiveStrategyService service;

    LiveStrategyTicker(LiveStrategies strategies, LiveStrategyService service) {
        this.strategies = strategies;
        this.service = service;
    }

    @Scheduled(cron = "${floorlight.live-strategies.schedule:0 * * * * *}", zone = "UTC")
    public void decideForRunningStrategies() {
        for (LiveStrategy strategy : strategies.findRunning()) {
            try {
                service.decideFor(strategy.id());
            } catch (BusinessException | LiveEngineUnavailable postponed) {
                LOGGER.info("décision reportée pour {} : {}", strategy.symbol(), postponed.getMessage());
            }
        }
    }
}
