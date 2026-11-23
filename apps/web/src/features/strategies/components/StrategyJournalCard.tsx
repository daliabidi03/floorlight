import { type ReactNode, useId } from "react";

import type {
  BacktestResponse,
  StrategyResultResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";

import { BacktestSecondaryFigures } from "./BacktestFigures";
import { BacktestStatusBar } from "./BacktestStatusBar";
import { RecentBacktestsTimeline } from "./RecentBacktestsTimeline";

/** Une partie titrée du journal, séparée de la précédente par un filet. */
function JournalPart({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2 border-t border-border pt-4 first:border-t-0 first:pt-0"
    >
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * Le journal de stratégie, colonne de droite de l'espace de travail (EXT-236-R2, image 1) : ce
 * backtest (ce qui a été rejoué et comment), les autres chiffres de la stratégie détaillée, la
 * frise des derniers backtests, puis l'avertissement. Sans résultat ouvert : la frise seule.
 */
export function StrategyJournalCard({
  backtest = null,
  detailed = null,
}: {
  backtest?: BacktestResponse | null;
  detailed?: StrategyResultResponse | null;
}) {
  return (
    <Card isPanel title="Journal de stratégie" headingLevel={2}>
      <div className="flex flex-col gap-4">
        {backtest !== null && (
          <JournalPart title="Ce backtest">
            <BacktestStatusBar backtest={backtest} isStacked />
          </JournalPart>
        )}
        {backtest !== null && detailed !== null && (
          <JournalPart title={`Chiffres : ${detailed.name}`}>
            <BacktestSecondaryFigures
              strategy={detailed}
              currency={backtest.currency}
              initialCapital={backtest.initialCapital}
            />
          </JournalPart>
        )}
        <JournalPart title="Derniers backtests">
          <RecentBacktestsTimeline currentId={backtest?.id ?? null} />
        </JournalPart>
        <Notice tone="info" title="Simulation éducative">
          Un résultat passé ne promet rien pour l'avenir. Aucun conseil en investissement.
        </Notice>
      </div>
    </Card>
  );
}
