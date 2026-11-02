import type { ComponentType } from "react";

import type {
  LessonDiagramResponse,
  LessonDiagramResponseType,
} from "@/shared/lib/api/generated/core-api";

import { BondPriceDiagram } from "./BondPriceDiagram";
import { CandlestickDiagram } from "./CandlestickDiagram";
import { CommodityDiagram } from "./CommodityDiagram";
import { CostDragDiagram } from "./CostDragDiagram";
import { CurrencyDiagram } from "./CurrencyDiagram";
import { DiversificationDiagram } from "./DiversificationDiagram";
import { HedgeDiagram } from "./HedgeDiagram";
import { MovingAverageDiagram } from "./MovingAverageDiagram";
import { OptionPayoffDiagram } from "./OptionPayoffDiagram";
import { OrderBookDiagram } from "./OrderBookDiagram";
import { OrderTypesDiagram } from "./OrderTypesDiagram";
import { PositionPnlDiagram } from "./PositionPnlDiagram";
import { ProtectionsDiagram } from "./ProtectionsDiagram";
import { RsiDiagram } from "./RsiDiagram";
import { SharpeDiagram } from "./SharpeDiagram";
import { SpreadDiagram } from "./SpreadDiagram";
import { StrategyPayoffDiagram } from "./StrategyPayoffDiagram";
import { TotalReturnDiagram } from "./TotalReturnDiagram";
import { TradingCostsDiagram } from "./TradingCostsDiagram";
import { ValueAtRiskDiagram } from "./ValueAtRiskDiagram";
import { VolatilityDiagram } from "./VolatilityDiagram";

type DiagramComponent = ComponentType<{ diagram: LessonDiagramResponse }>;

/** Un schéma par type (ADR-023 D4) : le contrat de l'API les liste tous, aucun n'est oublié. */
const DIAGRAMS: Record<LessonDiagramResponseType, DiagramComponent> = {
  ORDER_BOOK: OrderBookDiagram,
  TOTAL_RETURN: TotalReturnDiagram,
  BOND_PRICE: BondPriceDiagram,
  COMMODITY_CONTRACT: CommodityDiagram,
  FX_CONVERSION: CurrencyDiagram,
  BID_ASK_SPREAD: SpreadDiagram,
  ORDER_TYPES: OrderTypesDiagram,
  POSITION_PNL: PositionPnlDiagram,
  VOLATILITY_RANGE: VolatilityDiagram,
  PROTECTIONS: ProtectionsDiagram,
  DIVERSIFICATION: DiversificationDiagram,
  TRADING_COSTS: TradingCostsDiagram,
  CANDLESTICK: CandlestickDiagram,
  MOVING_AVERAGE: MovingAverageDiagram,
  RSI_GAUGE: RsiDiagram,
  VALUE_AT_RISK: ValueAtRiskDiagram,
  SHARPE_RATIO: SharpeDiagram,
  COST_DRAG: CostDragDiagram,
  OPTION_PAYOFF: OptionPayoffDiagram,
  STRATEGY_PAYOFF: StrategyPayoffDiagram,
  HEDGE: HedgeDiagram,
};

/** Le schéma interactif d'une leçon, selon son type. */
export function LessonDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const Diagram = DIAGRAMS[diagram.type];
  return <Diagram diagram={diagram} />;
}
