/**
 * Formules des schémas interactifs de l'Académie (F-EDU-01 à F-EDU-21, docs/formules.md ;
 * ADR-023 D4). Des calculs d'une ligne, refaits à chaque mouvement de curseur pour illustrer une
 * leçon ; les calculs qui comptent (exécution, risque d'un portefeuille) restent dans les services.
 * Les pourcentages arrivent comme dans la leçon : 5 pour 5 %.
 */

const PERCENT = 100;
const BASIS_POINTS = 10_000;
/** Séances de Bourse dans une année (CLAUDE.md §9). */
export const TRADING_DAYS_PER_YEAR = 252;
/** Quantile de la loi normale pour 95 % des séances, des deux côtés. */
const TWO_SIDED_Z_95 = 1.96;
/** Quantiles de la loi normale (une queue) des niveaux de confiance proposés, arrondis comme dans la leçon. */
export const VAR_Z_SCORES: Record<number, number> = { 95: 1.645, 99: 2.326 };
export const RSI_OVERBOUGHT = 70;
export const RSI_OVERSOLD = 30;

export interface BookLevel {
  price: number;
  quantity: number;
}

/** F-EDU-01 : un achat au marché prend les vendeurs du moins cher au plus cher. */
export function marketBuyFill(asks: BookLevel[], buyQuantity: number) {
  let remaining = buyQuantity;
  const levels = [...asks]
    .sort((first, second) => first.price - second.price)
    .map((level) => {
      const taken = Math.min(remaining, level.quantity);
      remaining -= taken;
      return { ...level, taken };
    });
  const filled = buyQuantity - remaining;
  const cost = levels.reduce((sum, level) => sum + level.taken * level.price, 0);
  const lastTaken = levels.filter((level) => level.taken > 0).at(-1);
  return {
    /** Chaque niveau vendeur, du moins cher au plus cher, avec la quantité prise par l'achat. */
    levels,
    filled,
    unfilled: remaining,
    cost,
    averagePrice: filled > 0 ? cost / filled : null,
    lastPrice: lastTaken?.price ?? null,
  };
}

/** F-EDU-02 : rendement total d'une action, plus-value et dividende. */
export function totalReturn(
  buyPrice: number,
  sellPrice: number,
  dividend: number,
  quantity: number,
) {
  const gainPerShare = sellPrice - buyPrice + dividend;
  return { gain: gainPerShare * quantity, returnRatio: gainPerShare / buyPrice };
}

/** F-EDU-03 : prix d'une obligation à coupon annuel, flux actualisés au taux du marché. */
export function bondPrice(
  faceValue: number,
  couponRatePercent: number,
  years: number,
  marketRatePercent: number,
): number {
  const coupon = (faceValue * couponRatePercent) / PERCENT;
  const rate = marketRatePercent / PERCENT;
  let price = 0;
  for (let year = 1; year <= years; year += 1) {
    price += coupon / (1 + rate) ** year;
  }
  return price + faceValue / (1 + rate) ** years;
}

/** F-EDU-04 : exposition à une matière première et gain pour une variation du prix. */
export function commodityExposure(
  price: number,
  unitsPerContract: number,
  contracts: number,
  priceChangePercent: number,
) {
  const exposure = price * unitsPerContract * contracts;
  return { exposure, gain: (exposure * priceChangePercent) / PERCENT };
}

/** F-EDU-05 : valeur d'un montant en devise étrangère avant et après une variation du taux. */
export function currencyValue(amount: number, rate: number, rateChangePercent: number) {
  const newRate = rate * (1 + rateChangePercent / PERCENT);
  const before = amount * rate;
  const after = amount * newRate;
  return { newRate, before, after, gain: after - before };
}

/** F-EDU-06 : fourchette, en valeur et en points de base du prix moyen, et coût d'un aller-retour. */
export function spreadCost(bid: number, ask: number, quantity: number) {
  const mid = (bid + ask) / 2;
  const spread = ask - bid;
  return {
    mid,
    spread,
    spreadBps: (spread / mid) * BASIS_POINTS,
    roundTripCost: spread * quantity,
  };
}

/** F-EDU-07 : un ordre à cours limité s'exécute-t-il tout de suite, et sinon quel mouvement attend-il ? */
export function limitOrderStatus(lastPrice: number, limitPrice: number, side: "BUY" | "SELL") {
  const isExecutableNow = side === "BUY" ? limitPrice >= lastPrice : limitPrice <= lastPrice;
  return { isExecutableNow, requiredMove: (limitPrice - lastPrice) / lastPrice };
}

/** F-EDU-08 : gain réalisé sur la part vendue au cours du moment, gain latent sur le reste. */
export function positionPnl(
  quantity: number,
  averagePrice: number,
  currentPrice: number,
  soldQuantity: number,
) {
  const sold = Math.min(soldQuantity, quantity);
  const gainPerShare = currentPrice - averagePrice;
  return {
    remaining: quantity - sold,
    realized: sold * gainPerShare,
    unrealized: (quantity - sold) * gainPerShare,
  };
}

/** F-EDU-09 : variation typique d'une séance (σ / √252) et sa plage à 95 % (loi normale). */
export function dailyRange(price: number, annualVolatilityPercent: number) {
  const dailyVolatility = annualVolatilityPercent / PERCENT / Math.sqrt(TRADING_DAYS_PER_YEAR);
  return {
    dailyVolatility,
    typicalMove: price * dailyVolatility,
    range95: TWO_SIDED_Z_95 * dailyVolatility,
  };
}

/** F-EDU-10 : seuils d'un stop-loss et d'un take-profit, perte limitée, gain visé et leur rapport. */
export function protectionLevels(
  entryPrice: number,
  quantity: number,
  stopLossPercent: number,
  takeProfitPercent: number,
) {
  const stopPrice = entryPrice * (1 - stopLossPercent / PERCENT);
  const takePrice = entryPrice * (1 + takeProfitPercent / PERCENT);
  const maxLoss = (entryPrice - stopPrice) * quantity;
  const targetGain = (takePrice - entryPrice) * quantity;
  return {
    stopPrice,
    takePrice,
    maxLoss,
    targetGain,
    rewardToRisk: maxLoss > 0 ? targetGain / maxLoss : null,
  };
}

/** F-EDU-11 : volatilité d'un portefeuille de deux actifs, selon leur corrélation. */
export function twoAssetVolatility(
  volatilityAPercent: number,
  volatilityBPercent: number,
  weightAPercent: number,
  correlation: number,
): number {
  const weightA = weightAPercent / PERCENT;
  const weightB = 1 - weightA;
  const volatilityA = volatilityAPercent / PERCENT;
  const volatilityB = volatilityBPercent / PERCENT;
  const variance =
    weightA ** 2 * volatilityA ** 2 +
    weightB ** 2 * volatilityB ** 2 +
    2 * weightA * weightB * correlation * volatilityA * volatilityB;
  return Math.sqrt(Math.max(0, variance));
}

/** F-EDU-12 : coût d'un ordre (frais et demi-fourchette) et de toute une année d'ordres. */
export function tradingCosts(
  amount: number,
  feeBps: number,
  spreadBps: number,
  tradesPerYear: number,
) {
  const perOrder = (amount * (feeBps + spreadBps / 2)) / BASIS_POINTS;
  const perYear = perOrder * tradesPerYear;
  return { perOrder, perYear, yearlyRatio: perYear / amount };
}

/** F-EDU-13 : les parties d'une bougie ; elle n'existe que si le plus haut et le plus bas l'encadrent. */
export function candleParts(open: number, high: number, low: number, close: number) {
  const top = Math.max(open, close);
  const bottom = Math.min(open, close);
  return {
    isBullish: close > open,
    isValid: high >= top && low <= bottom,
    body: top - bottom,
    upperWick: high - top,
    lowerWick: bottom - low,
  };
}

/** F-EDU-14 (F-ANA-01) : moyenne mobile simple ; null tant que la période n'est pas remplie. */
export function simpleMovingAverage(series: number[], period: number): (number | null)[] {
  return series.map((_, index) => {
    if (index + 1 < period) {
      return null;
    }
    const window = series.slice(index + 1 - period, index + 1);
    return window.reduce((sum, value) => sum + value, 0) / period;
  });
}

/** F-EDU-15 (F-ANA-02) : RSI à partir de la hausse moyenne et de la baisse moyenne. */
export function relativeStrengthIndex(averageGain: number, averageLoss: number): number {
  if (averageLoss === 0) {
    return PERCENT;
  }
  return PERCENT - PERCENT / (1 + averageGain / averageLoss);
}

/** Densité de la loi normale centrée réduite. */
function normalDensity(value: number): number {
  return Math.exp(-(value ** 2) / 2) / Math.sqrt(2 * Math.PI);
}

/** F-EDU-16 : VaR et Expected Shortfall paramétriques à 1 jour (loi normale), positives = pertes. */
export function parametricValueAtRisk(
  portfolioValue: number,
  dailyVolatilityPercent: number,
  confidencePercent: number,
) {
  const z = VAR_Z_SCORES[confidencePercent];
  if (z === undefined) {
    throw new Error(`Niveau de confiance non proposé : ${String(confidencePercent)} %`);
  }
  const loss = (portfolioValue * dailyVolatilityPercent) / PERCENT;
  const tail = 1 - confidencePercent / PERCENT;
  return { valueAtRisk: loss * z, expectedShortfall: (loss * normalDensity(z)) / tail };
}

/** F-EDU-17 : ratio de Sharpe, rendement en plus du taux sans risque par unité de volatilité. */
export function sharpeRatio(
  returnPercent: number,
  volatilityPercent: number,
  riskFreePercent: number,
) {
  return volatilityPercent > 0 ? (returnPercent - riskFreePercent) / volatilityPercent : null;
}

/** F-EDU-18 : rendement annuel après coûts, approché par une soustraction (sans intérêts composés). */
export function netReturnAfterCosts(
  grossPercent: number,
  tradesPerYear: number,
  costPerTradeBps: number,
) {
  const costPercent = (tradesPerYear * costPerTradeBps * PERCENT) / BASIS_POINTS;
  return { costPercent, netPercent: grossPercent - costPercent };
}

/** F-EDU-19 : gain d'un call ou d'un put acheté, par action, à l'échéance. */
export function optionPayoff(kind: "CALL" | "PUT", strike: number, premium: number, spot: number) {
  const value = kind === "CALL" ? Math.max(spot - strike, 0) : Math.max(strike - spot, 0);
  return {
    value,
    payoff: value - premium,
    breakEven: kind === "CALL" ? strike + premium : strike - premium,
  };
}

export type OptionStrategy = "COVERED_CALL" | "STRADDLE" | "BULL_CALL_SPREAD";

export interface StrategyLegs {
  stockPrice: number;
  lowStrike: number;
  highStrike: number;
  lowCallPremium: number;
  highCallPremium: number;
  putPremium: number;
}

/** F-EDU-20 : gain d'une stratégie d'options, par action, à l'échéance. */
export function strategyPayoff(strategy: OptionStrategy, legs: StrategyLegs, spot: number): number {
  const callValue = (strike: number) => Math.max(spot - strike, 0);
  switch (strategy) {
    case "COVERED_CALL":
      return spot - legs.stockPrice - callValue(legs.highStrike) + legs.highCallPremium;
    case "STRADDLE":
      return (
        callValue(legs.lowStrike) +
        Math.max(legs.lowStrike - spot, 0) -
        legs.lowCallPremium -
        legs.putPremium
      );
    case "BULL_CALL_SPREAD":
      return (
        callValue(legs.lowStrike) -
        callValue(legs.highStrike) -
        legs.lowCallPremium +
        legs.highCallPremium
      );
  }
}

/** F-EDU-21 : gain d'une exposition, de sa couverture et net, pour un mouvement du marché. */
export function hedgedResult(
  positionValue: number,
  hedgeRatioPercent: number,
  marketMovePercent: number,
) {
  const unhedged = (positionValue * marketMovePercent) / PERCENT;
  const hedge = (-unhedged * hedgeRatioPercent) / PERCENT;
  return { unhedged, hedge, net: unhedged + hedge };
}
