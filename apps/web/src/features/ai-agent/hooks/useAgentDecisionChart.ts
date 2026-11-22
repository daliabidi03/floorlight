import { useMemo } from "react";

import type { ChartMarker } from "@/features/markets/components/PriceChart";
import { type ChartBar, toChartBars } from "@/features/markets/utils/chart-data";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import {
  type DataSourceResponse,
  useGetCandles,
  useGetInstrument,
} from "@/shared/lib/api/generated/market-engine";

import { positionChanges } from "../utils/agent-text";

/** Bougies d'un jour : celles de la période de test de l'agent, prises parmi les plus récentes. */
const DAILY = "D1";
/** Au plus ce que le moteur de marché renvoie en une fois (`MAX_CANDLES`). */
const MAX_CANDLES = 2_000;
/** Séances de marge au-delà des décisions : les jours écoulés depuis la fin du test. */
const SESSIONS_PER_CALENDAR_DAY = 5 / 7;
const MS_PER_DAY = 86_400_000;
const MS_PER_SECOND = 1_000;
const MARGIN_SESSIONS = 30;
/** La lettre du repère : A pour une entrée (achat), V pour une sortie (vente). */
export const BUY_MARK = "A";
export const SELL_MARK = "V";

function dayOf(bar: ChartBar): string {
  return new Date(bar.time * MS_PER_SECOND).toISOString().slice(0, 10);
}

/** Combien de bougies demander pour remonter jusqu'au premier jour du test. */
export function candlesToCover(firstDay: string, today: Date): number {
  const calendarDays = (today.getTime() - Date.parse(firstDay)) / MS_PER_DAY;
  return Math.min(
    MAX_CANDLES,
    Math.ceil(calendarDays * SESSIONS_PER_CALENDAR_DAY) + MARGIN_SESSIONS,
  );
}

/**
 * Le cours de l'instrument sur la période de test de l'agent (EXT-233), bougies et volume du moteur
 * de marché, avec un repère (flèche et lettre A ou V) à chaque séance où l'agent change de position.
 */
export function useAgentDecisionChart(run: AgentRunResponse) {
  const instrument = useGetInstrument(run.symbol);
  const candles = useGetCandles(run.symbol, {
    timeframe: DAILY,
    limit: candlesToCover(run.testFirstDay, new Date()),
  });
  const response = candles.data?.status === 200 ? candles.data.data : null;
  const bars = useMemo(
    () =>
      response === null
        ? []
        : toChartBars(response.candles).filter((bar) => {
            const day = dayOf(bar);
            return day >= run.testFirstDay && day <= run.testLastDay;
          }),
    [response, run.testFirstDay, run.testLastDay],
  );
  const markers = useMemo<ChartMarker[]>(() => {
    const changes = new Map(positionChanges(run.decisions).map((item) => [item.day, item]));
    return bars.flatMap((bar) => {
      const decision = changes.get(dayOf(bar));
      if (decision === undefined) {
        return [];
      }
      // Une lettre et une flèche : les mots entiers se chevauchaient sur une année de bougies
      const isBuy = decision.isInvested;
      return [
        {
          time: bar.time,
          text: isBuy ? BUY_MARK : SELL_MARK,
          tone: "neutral" as const,
          direction: isBuy ? ("up" as const) : ("down" as const),
        },
      ];
    });
  }, [bars, run.decisions]);
  const details = instrument.data?.status === 200 ? instrument.data.data : null;
  const sources: DataSourceResponse[] = response?.sources ?? [];
  return {
    bars,
    markers,
    sources,
    instrument: details,
    isLoading: candles.isPending || instrument.isPending,
    hasError: candles.isError || instrument.isError,
    retry: () => {
      void candles.refetch();
      void instrument.refetch();
    },
  };
}
