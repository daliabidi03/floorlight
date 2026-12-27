import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { Link } from "react-router";

import { GlanceTile } from "@/features/profile/components/GlanceTile";
import { resultsPath } from "@/features/stress-testing/utils/launch-steps";
import { ratioText } from "@/features/stress-testing/utils/verdict";
import { formatDate, formatNumber } from "@/shared/i18n/format";
import type { StressRunSummaryResponse, Zone } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useAnalystDashboard } from "../hooks/useAnalystDashboard";
import { useDashboardPeriod } from "../hooks/useDashboardPeriod";
import { bankScenarioHeatmap, type HeatCell } from "../utils/bank-scenario-heatmap";
import { DASHBOARD_PERIODS, isInPeriod } from "../utils/dashboard-period";

const RECENT_RUNS = 5;
const ZONES: Record<Zone, { label: string; className: string; Icon: typeof CircleCheck }> = {
  GREEN: { label: "Verte", className: "bg-gain/15 text-gain-text", Icon: CircleCheck },
  ORANGE: { label: "Orange", className: "bg-warning/15 text-warning-text", Icon: TriangleAlert },
  RED: { label: "Rouge", className: "bg-loss/15 text-loss-text", Icon: CircleAlert },
};
const LIGHT_TONES: Record<Zone, "gain" | "loss" | "neutral"> = {
  GREEN: "gain",
  ORANGE: "neutral",
  RED: "loss",
};

function zoneOf(value: string): Zone {
  return value === "RED" || value === "ORANGE" ? value : "GREEN";
}

/** Une case de la carte : la zone en mot et en icône, la solvabilité au plus bas, le test en lien. */
function Cell({ cell }: { cell: HeatCell | null }) {
  if (cell === null) {
    return (
      <td className="px-2 py-1.5 text-center text-text-faint">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Pas testé</span>
      </td>
    );
  }
  const { label, className, Icon } = ZONES[zoneOf(cell.zone)];
  return (
    <td className="px-1 py-1">
      <Link
        to={resultsPath(cell.runId)}
        className={classNames(
          "flex items-center justify-center gap-1 rounded-field px-2 py-1.5 font-numeric text-xs whitespace-nowrap",
          className,
        )}
      >
        <Icon size={12} aria-hidden="true" />
        <span className="sr-only">{label}, solvabilité au plus bas </span>
        {ratioText(cell.solvencyLowest)}
      </Link>
    </td>
  );
}

/** La carte de chaleur banques × scénarios (EXT-204) : vrais noms, une case par dernier test. */
function BankScenarioHeatmapCard({ runs }: { runs: StressRunSummaryResponse[] }) {
  const heatmap = bankScenarioHeatmap(runs);
  return (
    <Card title="Banques × scénarios" actions={<DataBadge kind="simulated" />}>
      {heatmap.banks.length === 0 ? (
        <EmptyState
          isCompact
          title="Aucun test sur la période"
          description="Lancez un test, ou choisissez une période plus longue."
          action={
            <ButtonLink to="/stress-testing" variant="secondary">
              Lancer un stress test
            </ButtonLink>
          }
        />
      ) : (
        // « relative » : les textes pour lecteurs d'écran (position absolue) restent dans la zone qui
        // défile ; sans lui, ils élargissaient la page de 108 px à 390 px (EXT-209)
        <div className="relative overflow-x-auto">
          <table
            className={classNames(
              "w-full border-separate border-spacing-0 text-sm",
              // Un ou deux scénarios tiennent sur un téléphone : leurs cases ne sortent pas du cadre
              heatmap.scenarios.length > 2 && "min-w-[32rem]",
            )}
          >
            <caption className="sr-only">
              Zone la plus grave et solvabilité au plus bas de chaque banque, par scénario
            </caption>
            <thead>
              <tr className="text-xs text-text-muted">
                <th scope="col" className="py-2 pr-3 text-left font-medium">
                  Banque
                </th>
                {heatmap.scenarios.map((scenario) => (
                  <th key={scenario.code} scope="col" className="px-2 py-2 text-center font-medium">
                    {scenario.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {heatmap.banks.map((bank) => (
                <tr key={bank.code}>
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal text-text">
                    {bank.name}
                  </th>
                  {bank.cells.map((cell, index) => (
                    <Cell key={heatmap.scenarios[index]?.code ?? index} cell={cell} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Les derniers stress tests, chacun vers son espace de résultats (EXT-204). */
function RecentRuns({ runs }: { runs: StressRunSummaryResponse[] }) {
  return (
    <Card title="Dernières simulations">
      {runs.length === 0 ? (
        <p className="text-sm text-text-muted">Aucune sur la période.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--hairline)] text-sm">
          {runs.slice(0, RECENT_RUNS).map((run) => {
            const red = run.testedBanks.filter((bank) => bank.worstZone === "RED").length;
            return (
              <li key={run.id} className="flex items-center justify-between gap-3 py-2">
                <Link to={resultsPath(run.id)} className="min-w-0 truncate text-text underline">
                  {run.scenarioName}
                </Link>
                <span className="flex shrink-0 items-center gap-2 font-numeric text-xs text-text-muted">
                  <span>{formatDate(run.computedAt)}</span>
                  <span>
                    {formatNumber(red, 0)}/{formatNumber(run.testedBanks.length, 0)}
                    {" en zone rouge"}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/**
 * Tableau de bord de l'analyste (EXT-127, EXT-204) : quatre chiffres, la carte banques × scénarios
 * aux vrais noms, ses dernières simulations et notre chaîne face au superviseur. La période de la
 * barre commune choisit les tests comptés.
 */
export function AnalystDashboard() {
  const { runs, stress, stressProblem, retryStress, publishedScenarios, comparison } =
    useAnalystDashboard();
  const [period] = useDashboardPeriod();
  const periodName = DASHBOARD_PERIODS.find((found) => found.code === period)?.name ?? "";
  const now = new Date();
  const inPeriod = (runs ?? []).filter((run) => isInPeriod(run.computedAt, period, now));
  const isStressPending = stress === undefined && stressProblem === null;
  const reading = stress?.reading ?? null;
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Le stress testing en quatre chiffres"
        className="grid grid-cols-2 gap-4 xl:grid-cols-4"
      >
        <GlanceTile
          module="/stress-testing"
          label="Stress tests lancés"
          to="/my-analyses?onglet=stress-tests"
          value={runs === null ? null : formatNumber(inPeriod.length, 0)}
          detail={`Sur ${periodName}`}
        />
        <GlanceTile
          module="/stress-testing"
          label="Sous le seuil"
          to="/stress-testing"
          value={
            isStressPending
              ? null
              : reading === null
                ? "—"
                : `${formatNumber(reading.belowSolvency.length, 0)} / ${formatNumber(reading.banks.length, 0)}`
          }
          detail={
            reading?.solvencyThreshold == null
              ? ""
              : `Solvabilité sous ${ratioText(reading.solvencyThreshold)}`
          }
        />
        <GlanceTile
          module="/stress-testing/scenarios-and-thresholds"
          label="Scénarios publiés"
          to="/stress-testing/scenarios-and-thresholds"
          value={publishedScenarios === null ? null : formatNumber(publishedScenarios, 0)}
          detail="Pour tous les analystes"
        />
        <GlanceTile
          module="/stress-testing"
          label="Dernier résultat"
          to={stress == null ? "/stress-testing" : resultsPath(stress.run.id)}
          value={isStressPending ? null : reading === null ? "—" : ZONES[reading.light].label}
          tone={reading === null ? "neutral" : LIGHT_TONES[reading.light]}
          detail={
            stress == null
              ? ""
              : [`« ${stress.run.scenarioName} »`, reading?.note].filter(Boolean).join(" · ")
          }
        />
      </section>
      {stressProblem !== null && (
        <ErrorState
          message={stressProblem.detail}
          correlationId={stressProblem.correlationId}
          onRetry={retryStress}
        />
      )}
      {runs === null && stressProblem === null && <Skeleton className="h-64 w-full" />}
      {runs !== null && (
        <div className="flex flex-col gap-6">
          <BankScenarioHeatmapCard runs={inPeriod} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <RecentRuns runs={inPeriod} />
            <Card title="Face au superviseur">
              {comparison === null ? (
                <Skeleton className="h-16 w-full" />
              ) : (
                <div className="flex flex-col gap-3">
                  <dl className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-xs text-text-muted">Baisse médiane EBA</dt>
                      <dd className="font-numeric text-lg text-text">
                        {formatNumber(comparison.medianEbaDepletion, 1)} pt
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-text-muted">Floorlight</dt>
                      <dd className="font-numeric text-lg text-text">
                        {formatNumber(comparison.medianOurDepletion, 1)} pt
                      </dd>
                    </div>
                  </dl>
                  {/* Hors de la liste : un <dl> ne contient que des paires terme-valeur (axe) */}
                  <Link
                    to="/stress-testing?onglet=banks"
                    className="text-sm text-accent-text underline"
                  >
                    {formatNumber(comparison.banks.length, 0)} banques de l'EBA comparées
                  </Link>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
