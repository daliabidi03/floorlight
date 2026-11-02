import { describe, expect, it } from "vitest";

import {
  bondPrice,
  candleParts,
  commodityExposure,
  currencyValue,
  dailyRange,
  hedgedResult,
  limitOrderStatus,
  marketBuyFill,
  netReturnAfterCosts,
  optionPayoff,
  parametricValueAtRisk,
  positionPnl,
  protectionLevels,
  relativeStrengthIndex,
  sharpeRatio,
  simpleMovingAverage,
  spreadCost,
  strategyPayoff,
  totalReturn,
  tradingCosts,
  twoAssetVolatility,
} from "./diagram-formulas";

/** Chaque exemple est celui de la leçon, calculé à la main (docs/formules.md, F-EDU-01 à 21). */
describe("formules des schémas de l'Académie", () => {
  it("F-EDU-01 : 300 actions achetées sur 200 à 18,50 et 100 à 18,55", () => {
    const fill = marketBuyFill(
      [
        { price: 18.55, quantity: 300 },
        { price: 18.5, quantity: 200 },
      ],
      300,
    );
    expect(fill.cost).toBeCloseTo(5555, 6);
    expect(fill.averagePrice).toBeCloseTo(18.5167, 4);
    expect(fill.lastPrice).toBe(18.55);
    expect(marketBuyFill([{ price: 10, quantity: 100 }], 150)).toMatchObject({
      filled: 100,
      unfilled: 50,
    });
  });

  it("F-EDU-02 : 50 actions de 20 à 22 TND, dividende 0,80 : +140 TND, +14 %", () => {
    const result = totalReturn(20, 22, 0.8, 50);
    expect(result.gain).toBeCloseTo(140, 6);
    expect(result.returnRatio).toBeCloseTo(0.14, 10);
  });

  it("F-EDU-03 : nominal 1 000, coupon 5 %, 3 ans : 1 000 à 5 %, 973,27 à 6 %", () => {
    expect(bondPrice(1000, 5, 3, 5)).toBeCloseTo(1000, 6);
    expect(bondPrice(1000, 5, 3, 6)).toBeCloseTo(973.27, 2);
    expect(bondPrice(1000, 4, 10, 6)).toBeCloseTo(852.8, 2);
  });

  it("F-EDU-04 : 1 000 barils à 75 USD, +4 % : exposition 75 000, gain 3 000", () => {
    expect(commodityExposure(75, 1000, 1, 4)).toEqual({ exposure: 75_000, gain: 3_000 });
  });

  it("F-EDU-05 : 1 000 EUR à 3,40 TND, l'euro +2 % : 3 468 TND, +68 TND", () => {
    const value = currencyValue(1000, 3.4, 2);
    expect(value.newRate).toBeCloseTo(3.468, 10);
    expect(value.after).toBeCloseTo(3468, 6);
    expect(value.gain).toBeCloseTo(68, 6);
  });

  it("F-EDU-06 : 71,20 / 71,26 sur 100 actions : 0,06, 8,4 points de base, 6 USD", () => {
    const cost = spreadCost(71.2, 71.26, 100);
    expect(cost.spread).toBeCloseTo(0.06, 10);
    expect(cost.spreadBps).toBeCloseTo(8.42, 2);
    expect(cost.roundTripCost).toBeCloseTo(6, 6);
  });

  it("F-EDU-07 : achat limité à 70 sur un cours de 71,23 : en attente d'une baisse de 1,73 %", () => {
    const waiting = limitOrderStatus(71.23, 70, "BUY");
    expect(waiting.isExecutableNow).toBe(false);
    expect(waiting.requiredMove).toBeCloseTo(-0.01727, 5);
    expect(limitOrderStatus(71.23, 72, "BUY").isExecutableNow).toBe(true);
    expect(limitOrderStatus(71.23, 70, "SELL").isExecutableNow).toBe(true);
  });

  it("F-EDU-08 : 20 actions à 71, cours 74, 5 vendues : réalisé 15, latent 45", () => {
    expect(positionPnl(20, 71, 74, 5)).toEqual({ remaining: 15, realized: 15, unrealized: 45 });
  });

  it("F-EDU-09 : volatilité de 20 % par an : 1,26 % par séance, ±2,47 % à 95 %", () => {
    const range = dailyRange(100, 20);
    expect(range.dailyVolatility).toBeCloseTo(0.0126, 4);
    expect(range.typicalMove).toBeCloseTo(1.26, 2);
    expect(range.range95).toBeCloseTo(0.0247, 4);
  });

  it("F-EDU-10 : 50 actions à 40, stop −5 %, objectif +10 % : 38 et 44, 100 contre 200", () => {
    const levels = protectionLevels(40, 50, 5, 10);
    expect(levels.stopPrice).toBeCloseTo(38, 10);
    expect(levels.takePrice).toBeCloseTo(44, 10);
    expect(levels.maxLoss).toBeCloseTo(100, 6);
    expect(levels.targetGain).toBeCloseTo(200, 6);
    expect(levels.rewardToRisk).toBeCloseTo(2, 10);
  });

  it("F-EDU-11 : 20 % et 30 % à parts égales : 25 %, 18,0 % et 13,2 % selon la corrélation", () => {
    expect(twoAssetVolatility(20, 30, 50, 1)).toBeCloseTo(0.25, 10);
    expect(twoAssetVolatility(20, 30, 50, 0)).toBeCloseTo(0.1803, 4);
    expect(twoAssetVolatility(20, 30, 50, -0.5)).toBeCloseTo(0.1323, 4);
  });

  it("F-EDU-12 : ordres de 5 000 TND, frais 40 pb, fourchette 30 pb : 27,50 par ordre, 550 sur 20", () => {
    const costs = tradingCosts(5000, 40, 30, 20);
    expect(costs.perOrder).toBeCloseTo(27.5, 10);
    expect(costs.perYear).toBeCloseTo(550, 6);
    expect(costs.yearlyRatio).toBeCloseTo(0.11, 10);
  });

  it("F-EDU-13 : 10,00 / 10,60 / 9,80 / 10,40 : haussière, corps 0,40, mèches 0,20", () => {
    const candle = candleParts(10, 10.6, 9.8, 10.4);
    expect(candle.isBullish).toBe(true);
    expect(candle.isValid).toBe(true);
    expect(candle.body).toBeCloseTo(0.4, 10);
    expect(candle.upperWick).toBeCloseTo(0.2, 10);
    expect(candle.lowerWick).toBeCloseTo(0.2, 10);
    expect(candleParts(10, 10.2, 9.8, 10.4).isValid).toBe(false);
  });

  it("F-EDU-14 : clôtures 10 à 14 : moyenne sur 5 = 12, sur 3 = 13", () => {
    const closes = [10, 11, 12, 13, 14];
    expect(simpleMovingAverage(closes, 5)).toEqual([null, null, null, null, 12]);
    expect(simpleMovingAverage(closes, 3).at(-1)).toBe(13);
  });

  it("F-EDU-15 : hausse moyenne 1,20, baisse moyenne 0,60 : RSI 66,7", () => {
    expect(relativeStrengthIndex(1.2, 0.6)).toBeCloseTo(66.67, 2);
    expect(relativeStrengthIndex(1, 0)).toBe(100);
  });

  it("F-EDU-16 : 100 000 TND, 1,5 % par séance : VaR 95 % 2 467,50, ES 3 093 ; VaR 99 % 3 489", () => {
    const at95 = parametricValueAtRisk(100_000, 1.5, 95);
    expect(at95.valueAtRisk).toBeCloseTo(2467.5, 6);
    expect(at95.expectedShortfall).toBeCloseTo(3093.3, 1);
    expect(parametricValueAtRisk(100_000, 1.5, 99).valueAtRisk).toBeCloseTo(3489, 6);
    expect(() => parametricValueAtRisk(100_000, 1.5, 90)).toThrow("non proposé");
  });

  it("F-EDU-17 : 12 % de rendement, 16 % de volatilité, 4 % sans risque : Sharpe 0,50", () => {
    expect(sharpeRatio(12, 16, 4)).toBeCloseTo(0.5, 10);
    expect(sharpeRatio(9, 8, 4)).toBeCloseTo(0.625, 10);
    expect(sharpeRatio(9, 0, 4)).toBeNull();
  });

  it("F-EDU-18 : 15 % avant coûts, 50 ordres à 25 pb : 12,5 % de coûts, 2,5 % net", () => {
    expect(netReturnAfterCosts(15, 50, 25)).toEqual({ costPercent: 12.5, netPercent: 2.5 });
  });

  it("F-EDU-19 : call 100 payé 4 à 110 : +6 ; à 95 : −4 ; put 100 payé 3 à 90 : +7", () => {
    expect(optionPayoff("CALL", 100, 4, 110)).toEqual({ value: 10, payoff: 6, breakEven: 104 });
    expect(optionPayoff("CALL", 100, 4, 95).payoff).toBe(-4);
    expect(optionPayoff("PUT", 100, 3, 90).payoff).toBe(7);
  });

  it("F-EDU-20 : call couvert, straddle et spread haussier de la leçon", () => {
    const legs = {
      stockPrice: 100,
      lowStrike: 100,
      highStrike: 110,
      lowCallPremium: 4,
      highCallPremium: 1.5,
      putPremium: 3.5,
    };
    expect(strategyPayoff("COVERED_CALL", legs, 120)).toBeCloseTo(11.5, 10);
    expect(strategyPayoff("COVERED_CALL", legs, 90)).toBeCloseTo(-8.5, 10);
    expect(strategyPayoff("STRADDLE", legs, 100)).toBeCloseTo(-7.5, 10);
    expect(strategyPayoff("STRADDLE", legs, 107.5)).toBeCloseTo(0, 10);
    expect(strategyPayoff("BULL_CALL_SPREAD", legs, 120)).toBeCloseTo(7.5, 10);
    expect(strategyPayoff("BULL_CALL_SPREAD", legs, 90)).toBeCloseTo(-2.5, 10);
  });

  it("F-EDU-21 : 34 000 TND couverts à 80 %, −3 % : −1 020, +816, −204 net", () => {
    const result = hedgedResult(34_000, 80, -3);
    expect(result.unhedged).toBeCloseTo(-1020, 6);
    expect(result.hedge).toBeCloseTo(816, 6);
    expect(result.net).toBeCloseTo(-204, 6);
  });
});
