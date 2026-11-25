import { Play } from "lucide-react";
import { useId } from "react";

import type { BankSummaryResponse, ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";

import type { StressLaunch } from "../hooks/useStressLaunch";
import { SEVERITY_LABELS } from "../utils/analyses";
import { yearSpan } from "../utils/stress-results";
import { LaunchSteps } from "./LaunchSteps";
import { BankTile } from "./terminal/BankTile";
import { ScenarioTile } from "./terminal/ScenarioTile";
import { SeverityTile } from "./terminal/SeverityTile";

/** « BIAT +1 · Récession · Modéré · 2025–2027 » : ce que le bouton va lancer. */
function launchSummary(launch: StressLaunch, banks: BankSummaryResponse[]): string {
  const first = banks.find((bank) => bank.code === launch.chosenBanks[0]);
  const others = launch.chosenBanks.length - 1;
  const bank = first === undefined ? "" : `${first.name}${others > 0 ? ` +${String(others)}` : ""}`;
  const scenario =
    launch.chosenScenarios.length > 1
      ? `${String(launch.chosenScenarios.length)} scénarios`
      : (launch.chosenScenarios[0]?.name ?? "");
  const years = launch.chosenScenarios[0]?.years ?? [];
  return [bank, scenario, SEVERITY_LABELS[launch.severity], years.length > 0 ? yearSpan(years) : ""]
    .filter((part) => part !== "")
    .join(" · ");
}

/**
 * « Lancer le test » (EXT-217) : la grande case d'action, le vrai lancement, ou pourquoi pas. En
 * bleu, la couleur de l'action principale ; le vert reste aux gains, pertes et sens d'ordre (AUD-32).
 */
function LaunchTile({ launch, summary }: { launch: StressLaunch; summary: string }) {
  const summaryId = useId();
  const reasonId = useId();
  const isDisabled = launch.blockedReason !== null || launch.isStarting;
  return (
    <section
      aria-label="Lancer le test"
      className="flex h-full flex-col justify-center gap-2 rounded-card border border-accent/50 bg-accent/10 p-5"
    >
      <button
        type="submit"
        aria-label="Lancer le test"
        aria-describedby={`${summaryId}${launch.blockedReason === null ? "" : ` ${reasonId}`}`}
        disabled={isDisabled}
        className="group flex flex-col items-center gap-2 rounded-card px-3 py-3 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Play size={36} aria-hidden="true" className="fill-accent text-accent" />
        <span className="font-display text-xl text-accent-text">
          {launch.isStarting ? "Envoi…" : "Lancer le test"}
        </span>
      </button>
      <p id={summaryId} className="text-center text-sm text-text-muted">
        {summary}
      </p>
      {launch.blockedReason !== null && (
        <p id={reasonId} className="text-center text-xs text-text-muted">
          {launch.blockedReason}
        </p>
      )}
    </section>
  );
}

/**
 * Lancer un stress test (ST-00) : la rangée de configuration du terminal (EXT-214 à EXT-217) : banque, scénario, sévérité, puis la
 * case qui lance le vrai calcul. Sur un téléphone, « Lancer » vient juste après la banque. Le suivi
 * du calcul, ses étapes et l'annulation s'affichent sous la rangée.
 */
export function StressTestForm({
  launch,
  banks,
  scenarios,
  onReloadBanks,
}: {
  launch: StressLaunch;
  banks: BankSummaryResponse[];
  scenarios: ScenarioResponse[];
  onReloadBanks: () => void;
}) {
  const { job } = launch;
  return (
    <form
      aria-label="Lancer un stress test"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        launch.launch();
      }}
    >
      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[3fr_3.5fr_2.5fr_3fr]">
        {/* Bureau : l'ordre du DOM. Téléphone et tablette : « Lancer » juste après la banque */}
        <div className="order-1 min-w-0 xl:order-none">
          <BankTile
            banks={banks}
            chosen={launch.chosenBanks}
            recent={launch.recent}
            onChange={launch.setBanks}
            onReload={onReloadBanks}
          />
        </div>
        <div className="order-3 min-w-0 xl:order-none">
          <ScenarioTile
            scenarios={scenarios}
            chosenCodes={launch.scenarioCodes}
            severity={launch.severity}
            onToggle={launch.toggleScenario}
          />
        </div>
        <div className="order-4 min-w-0 xl:order-none">
          <SeverityTile
            value={launch.severity}
            onChange={launch.setSeverity}
            scenarios={launch.chosenScenarios}
          />
        </div>
        <div className="order-2 min-w-0 xl:order-none">
          <LaunchTile launch={launch} summary={launchSummary(launch, banks)} />
        </div>
      </div>
      {launch.problem !== null && (
        <Notice tone="error" title="Stress test refusé">
          {launch.problem.detail}
        </Notice>
      )}
      {launch.isRunning && job !== null && (
        <div className="flex flex-col gap-3">
          <LaunchSteps progress={job.progress} status={job.status} message={job.message} />
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={launch.cancel}
              disabled={launch.isCancelling}
            >
              {launch.isCancelling ? "Annulation…" : "Annuler le test"}
            </Button>
          </div>
        </div>
      )}
      {job !== null && (job.status === "FAILED" || job.status === "CANCELLED") && (
        <JobProgress
          title="Stress test"
          status={job.status}
          progress={job.progress}
          message={job.message}
          error={job.error}
          onCancel={launch.cancel}
          isCancelling={launch.isCancelling}
        />
      )}
    </form>
  );
}
