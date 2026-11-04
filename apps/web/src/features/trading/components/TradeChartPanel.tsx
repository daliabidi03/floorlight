import { CandlestickChart } from "lucide-react";

import { InstrumentChartCard } from "@/features/markets/components/InstrumentChartCard";
import { useInstrumentSheet } from "@/features/markets/hooks/useInstrumentSheet";
import { toProblem } from "@/shared/lib/api/problem";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";

/** Le graphique de l'instrument en cours d'ordre, chargé une fois celui-ci choisi. */
function ChosenInstrumentChart({ symbol }: { symbol: string }) {
  const sheet = useInstrumentSheet(symbol);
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
  return <InstrumentChartCard key={symbol} instrument={sheet.instrument} />;
}

/** Colonne de gauche de l'écran Trader : le marché que l'on regarde avant de décider. */
export function TradeChartPanel({ symbol }: { symbol: string }) {
  if (symbol === "") {
    return (
      <EmptyState
        icon={<CandlestickChart size={32} aria-hidden="true" />}
        title="Choisissez un instrument"
        description="Son graphique s'affiche ici : vous voyez le marché avant de décider."
      />
    );
  }
  return <ChosenInstrumentChart symbol={symbol} />;
}
