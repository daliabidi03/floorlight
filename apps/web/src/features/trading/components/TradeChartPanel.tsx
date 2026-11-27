import { InstrumentChartCard } from "@/features/markets/components/InstrumentChartCard";
import { useInstrumentSheet } from "@/features/markets/hooks/useInstrumentSheet";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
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

/**
 * « Analyse du marché », à droite du ticket (EXT-227) : le graphique de l'instrument en cours
 * d'ordre ; il suit l'instrument choisi dans le ticket ou dans la bande de suivi. Sans instrument,
 * un état vide sans image d'archive (ADR-101 D1).
 */
export function TradeChartPanel({ symbol }: { symbol: string }) {
  if (symbol === "") {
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
  return <ChosenInstrumentChart symbol={symbol} />;
}
