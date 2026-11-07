package tn.esprit.floorlight.trading.domain;

import java.util.List;

/** Le débriefing d'un portefeuille (EXT-03) : ses positions fermées et les habitudes qu'on y lit. */
public record PortfolioDebrief(List<PositionReview> positions, TradingHabits habits) {

    public PortfolioDebrief {
        positions = List.copyOf(positions);
    }
}
