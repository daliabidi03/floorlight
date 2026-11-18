import { useState } from "react";

import { formatPoints, formatRate } from "@/shared/i18n/format";
import type {
  BankSummaryResponse,
  HeatCellResponse,
  Zone,
} from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useScenarioHeatmap } from "../hooks/useScenarioHeatmap";
import { heatmapTakeaway } from "../utils/stress-results";
import { ZoneMark } from "./ZoneMark";

const RATE_DIGITS = 1;
/** Sur un téléphone, le nom du scénario reste visible quand le tableau défile. */
const SCENARIO_COLUMN =
  "px-3 py-2 text-sm font-medium max-md:sticky max-md:left-0 max-md:z-10 max-md:bg-surface-1";
const ZONE_CELLS: Record<Zone, string> = {
  GREEN: "bg-gain/10",
  ORANGE: "bg-warning/15",
  RED: "bg-loss/15",
};

function HeatCell({ cell }: { cell: HeatCellResponse }) {
  return (
    <td className={classNames("px-3 py-2 align-top", ZONE_CELLS[cell.zone])}>
      <span className="block font-numeric text-text">{formatRate(cell.worst, RATE_DIGITS)}</span>
      <span className="block font-numeric text-sm text-text-muted">
        {formatPoints(cell.change, RATE_DIGITS)}
      </span>
      <span className="block text-sm">
        <ZoneMark zone={cell.zone} />
      </span>
    </td>
  );
}

/**
 * Carte de chaleur scénarios × indicateurs (ST-RES-05, ST-MDL-06, XAI-VIS-04) : chaque case dit sa
 * valeur et sa zone en toutes lettres, la couleur ne fait que le souligner.
 */
export function ScenarioHeatmap({ banks }: { banks: BankSummaryResponse[] }) {
  const [bankCode, setBankCode] = useState(banks[0]?.code ?? "");
  const { rows, problem, retry } = useScenarioHeatmap(bankCode);
  const columns = rows?.[0]?.cells ?? [];
  return (
    <Card
      title="Ce que chaque scénario touche"
      actions={<DataBadge kind="simulated" />}
      description={`Chaque case : l'indicateur au plus mal, son écart à fin ${String(banks[0]?.baseYear ?? "")}, et sa zone.`}
      headingLevel={3}
    >
      <div className="flex flex-col gap-3">
        <div className="max-w-sm">
          <SelectField
            label="Banque"
            value={bankCode}
            onChange={(event) => {
              setBankCode(event.target.value);
            }}
            options={banks.map((bank) => ({ value: bank.code, label: bank.name }))}
          />
        </div>
        {rows !== null && (
          <>
            <TakeawayLine>{heatmapTakeaway(rows)}</TakeawayLine>
            {/* Trop de colonnes pour un téléphone : le tableau défile, pas la page */}
            <div
              className="relative overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label="Carte de chaleur"
            >
              <table className="w-full min-w-[56rem] border-separate border-spacing-0.5 text-left">
                <caption className="sr-only">Scénarios et indicateurs</caption>
                <thead>
                  <tr>
                    <th scope="col" className={classNames(SCENARIO_COLUMN, "text-text-muted")}>
                      Scénario
                    </th>
                    {columns.map((cell) => (
                      <th
                        key={cell.code}
                        scope="col"
                        className="px-3 py-2 text-sm font-medium text-text-muted"
                      >
                        {cell.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.code}>
                      <th scope="row" className={classNames(SCENARIO_COLUMN, "text-text")}>
                        {row.name}
                      </th>
                      {row.cells.map((cell) => (
                        <HeatCell key={cell.code} cell={cell} />
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {rows === null && problem === null && <Skeleton className="h-64 w-full" />}
      </div>
    </Card>
  );
}
