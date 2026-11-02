package tn.esprit.floorlight.learning.domain;

import java.util.List;

/**
 * Les schémas interactifs des leçons (ADR-023 D4), chacun avec les valeurs de départ qu'il attend
 * et, s'il en a, ses variantes. L'interface recalcule le schéma à chaque mouvement de curseur
 * (formules F-EDU de {@code docs/formules.md}).
 */
public enum DiagramType {
    ORDER_BOOK(
            List.of(
                    "askPrice1",
                    "askQuantity1",
                    "askPrice2",
                    "askQuantity2",
                    "askPrice3",
                    "askQuantity3",
                    "bidPrice1",
                    "bidQuantity1",
                    "bidPrice2",
                    "bidQuantity2",
                    "buyQuantity"),
            List.of()),
    TOTAL_RETURN(List.of("buyPrice", "sellPrice", "dividend", "quantity"), List.of()),
    BOND_PRICE(List.of("faceValue", "couponRate", "years", "marketRate"), List.of()),
    COMMODITY_CONTRACT(List.of("price", "unitsPerContract", "contracts", "priceChange"), List.of()),
    FX_CONVERSION(List.of("amount", "rate", "rateChange"), List.of()),
    BID_ASK_SPREAD(List.of("bid", "ask", "quantity"), List.of()),
    ORDER_TYPES(List.of("lastPrice", "limitPrice"), List.of("BUY", "SELL")),
    POSITION_PNL(List.of("quantity", "averagePrice", "currentPrice", "soldQuantity"), List.of()),
    VOLATILITY_RANGE(List.of("price", "annualVolatility"), List.of()),
    PROTECTIONS(List.of("entryPrice", "quantity", "stopLoss", "takeProfit"), List.of()),
    DIVERSIFICATION(List.of("volatilityA", "volatilityB", "weightA", "correlation"), List.of()),
    TRADING_COSTS(List.of("amount", "feeBps", "spreadBps", "tradesPerYear"), List.of()),
    CANDLESTICK(List.of("open", "high", "low", "close"), List.of()),
    MOVING_AVERAGE(List.of("shortPeriod", "longPeriod"), List.of()),
    RSI_GAUGE(List.of("averageGain", "averageLoss"), List.of()),
    VALUE_AT_RISK(List.of("portfolioValue", "dailyVolatility", "confidence"), List.of()),
    SHARPE_RATIO(List.of("annualReturn", "annualVolatility", "riskFreeRate"), List.of()),
    COST_DRAG(List.of("grossAnnualReturn", "tradesPerYear", "costPerTradeBps"), List.of()),
    OPTION_PAYOFF(List.of("strike", "premium", "spot"), List.of("CALL", "PUT")),
    STRATEGY_PAYOFF(
            List.of("stockPrice", "lowStrike", "highStrike", "lowCallPremium", "highCallPremium", "putPremium", "spot"),
            List.of("COVERED_CALL", "STRADDLE", "BULL_CALL_SPREAD")),
    HEDGE(List.of("positionValue", "hedgeRatio", "marketMove"), List.of());

    private final List<String> parameterNames;
    private final List<String> variants;

    DiagramType(List<String> parameterNames, List<String> variants) {
        this.parameterNames = parameterNames;
        this.variants = variants;
    }

    /** Les valeurs de départ que le schéma lit dans la leçon. */
    public List<String> parameterNames() {
        return parameterNames;
    }

    /** Les variantes permises ; vide si le schéma n'en a pas (sauf la paire d'un schéma de change). */
    public List<String> variants() {
        return variants;
    }
}
