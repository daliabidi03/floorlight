import type { BacktestMetricsResponse } from "@/shared/lib/api/generated/market-engine";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { TermLabel } from "@/shared/ui/TermLabel";

import { BACKTEST_MEASURES, type Better, type Measure } from "../utils/backtest-measures";

/** L'indice de la meilleure valeur d'une ligne, ou null (mesure sans sens, égalité, une seule). */
function bestIndex(values: (number | null)[], better: Better): number | null {
  const known = values.flatMap((value, index) => (value === null ? [] : [{ value, index }]));
  if (better === null || known.length < 2) {
    return null;
  }
  const sorted = [...known].sort((first, second) =>
    better === "higher" ? second.value - first.value : first.value - second.value,
  );
  const [first, second] = sorted;
  return first === undefined || first.value === second?.value ? null : first.index;
}

/** Une colonne du tableau : une stratégie d'un backtest. */
export interface MetricsColumn {
  key: string;
  header: string;
  metrics: BacktestMetricsResponse;
  currency: string;
}

interface MetricsComparisonTableProps {
  caption: string;
  columns: MetricsColumn[];
  csvFileName: string;
  /**
   * Faux quand des backtests de devises ou de capitaux différents sont côte à côte : seules les
   * mesures sans unité monétaire désignent alors une meilleure valeur.
   */
  areAmountsComparable: boolean;
}

/**
 * Les mesures de plusieurs stratégies, côte à côte (ANA-05 ; fiches F-STR et F-RSK de
 * docs/formules.md) : une ligne par mesure, une colonne par stratégie, la meilleure valeur de la
 * ligne écrite en gras et dite aux lecteurs d'écran (jamais par la seule couleur). Export CSV.
 */
export function MetricsComparisonTable({
  caption,
  columns,
  csvFileName,
  areAmountsComparable,
}: MetricsComparisonTableProps) {
  return (
    <DataTable<Measure>
      caption={caption}
      rows={[...BACKTEST_MEASURES]}
      getRowId={(measure) => measure.key}
      pageSize={BACKTEST_MEASURES.length}
      // Les libellés restent en place quand le tableau défile de côté (EXT-236-R2)
      hasStickyFirstColumn
      csvFileName={csvFileName}
      emptyState={<EmptyState title="Aucune mesure" description="Aucune stratégie à comparer." />}
      columns={[
        {
          key: "measure",
          header: "Mesure",
          // Sur une ligne : des rangées de même hauteur ; un tableau large défile de côté dans son
          // cadre (EXT-236-R2)
          render: (measure) => (
            <span className="whitespace-nowrap">
              {measure.glossaryCode === undefined ? (
                measure.label
              ) : (
                <TermLabel label={measure.label} code={measure.glossaryCode} />
              )}
            </span>
          ),
          csvValue: (measure) => measure.label,
        },
        ...columns.map((column, rank) => ({
          key: column.key,
          header: column.header,
          isNumeric: true,
          // Le nom d'une stratégie passe sur deux lignes au lieu d'élargir la colonne
          isHeaderWrapped: true,
          render: (measure: Measure) => {
            const isComparable = areAmountsComparable || !measure.isAmount;
            const best = isComparable
              ? bestIndex(
                  columns.map((item) => measure.valueOf(item.metrics)),
                  measure.better,
                )
              : null;
            const text = measure.textOf(column.metrics, column.currency);
            return best === rank ? (
              <strong className="font-semibold text-text">
                {text}
                <span className="sr-only"> (la meilleure)</span>
              </strong>
            ) : (
              text
            );
          },
          csvValue: (measure: Measure) => measure.csvOf(column.metrics),
        })),
      ]}
    />
  );
}
