import { useMemo, useState } from "react";

import { InstrumentChartCard } from "@/features/markets/components/InstrumentChartCard";
import { useInstrumentSheet } from "@/features/markets/hooks/useInstrumentSheet";
import type { OrderResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";

import { chartLineOf, chartOrdersOf } from "../utils/chart-order";
import { ChartOrderTools, NEW_ORDER } from "./ChartOrderTools";
import { ModifyOrderModal } from "./ModifyOrderModal";

interface TradeChartPanelProps {
  symbol: string;
  /** Ordres du portefeuille : ceux en attente sur cet instrument sont tracés (EXT-244). */
  orders: OrderResponse[] | null;
  /** Le cours cliqué, repris par le ticket. */
  onPricePick: (price: string) => void;
}

/** Le graphique de l'instrument en cours d'ordre, chargé une fois celui-ci choisi. */
function ChosenInstrumentChart({ symbol, orders, onPricePick }: TradeChartPanelProps) {
  const sheet = useInstrumentSheet(symbol);
  const [targetId, setTargetId] = useState(NEW_ORDER);
  const [movedTo, setMovedTo] = useState<string | null>(null);
  const waiting = useMemo(() => chartOrdersOf(orders, symbol), [orders, symbol]);
  const lines = useMemo(() => waiting.map(chartLineOf), [waiting]);
  // Un ordre exécuté ou annulé entre-temps n'est plus une cible : le clic prépare un nouvel ordre
  const target = waiting.find((order) => order.id === targetId);
  if (sheet.error !== null) {
    const problem = toProblem(sheet.error);
    return (
      <ErrorState
        message={problem.detail}
        correlationId={problem.correlationId}
        onRetry={sheet.retry}
      />
    );
  }
  if (sheet.instrument === null) {
    return <CandleSkeleton />;
  }
  return (
    <>
      <InstrumentChartCard
        instrument={sheet.instrument}
        orderLines={lines}
        onPricePick={target === undefined ? onPricePick : setMovedTo}
        orderTools={
          <ChartOrderTools
            orders={waiting}
            target={target?.id ?? NEW_ORDER}
            onTargetChange={setTargetId}
          />
        }
      />
      {target !== undefined && movedTo !== null && (
        <ModifyOrderModal
          order={target}
          movedTo={movedTo}
          onClose={() => {
            setMovedTo(null);
          }}
        />
      )}
    </>
  );
}

/**
 * « Analyse du marché », à droite du ticket (EXT-227) : le graphique de l'instrument en cours
 * d'ordre ; il suit l'instrument choisi dans le ticket ou dans la bande de suivi. Sans instrument,
 * un état vide sans image d'archive (ADR-101 D1).
 */
export function TradeChartPanel(props: TradeChartPanelProps) {
  if (props.symbol === "") {
    return (
      // Sur une ligne, 160 px au plus : le ticket et les ordres gardent la place (EXT-242, B.4)
      <EmptyState
        isCompact
        title="Choisissez un instrument"
        description="Dans le ticket ou la bande de suivi : son graphique s'affiche ici."
        action={
          <ButtonLink to="/markets" variant="secondary" size="sm">
            Parcourir les marchés
          </ButtonLink>
        }
      />
    );
  }
  return <ChosenInstrumentChart key={props.symbol} {...props} />;
}
