import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import type {
  BankSummaryResponse,
  ScenarioResponse,
  Severity,
} from "@/shared/lib/api/generated/risk-lab";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";

import { defaultBanks, readRecentBanks, rememberBanks } from "../utils/bank-search";
import { resultsPath } from "../utils/launch-steps";
import { useFollowedRiskJob } from "./useFollowedRiskJob";
import { useRunningStressJob, useStartStress } from "./useStressTests";

/** Au plus quatre scénarios combinés : leurs chocs s'additionnent. */
export const MAX_COMBINED = 4;
/** Le plus de banques qu'un test accepte (risk-lab, StressTestRequest). */
export const MAX_BANKS = 8;
const RUN_PERMISSION = "stress_test:run";

/** Les choix de départ : ceux d'un test à relancer (adresse), ou la crise choisie dans sa fiche. */
export interface LaunchStart {
  banks?: string[] | null;
  scenarios?: string[] | null;
  severity?: Severity | null;
}

function knownScenarios(codes: readonly string[], scenarios: ScenarioResponse[]): string[] {
  return codes.filter((code) => scenarios.some((item) => item.code === code));
}

/**
 * Le lancement d'un stress test (ST-00), partagé par les quatre cases du terminal (EXT-214 à
 * EXT-217) : banques, scénarios, sévérité, puis le vrai calcul suivi jusqu'à l'espace de résultats
 * (EXT-175, EXT-176). Un rôle sans `stress_test:run` voit pourquoi il ne peut pas lancer.
 */
export function useStressLaunch(
  banks: BankSummaryResponse[],
  scenarios: ScenarioResponse[],
  start: LaunchStart = {},
) {
  const user = useCurrentUser();
  const roles = user.account?.roles ?? [];
  // Les banques du rôle cochées d'abord (ADR-097 D2), jusqu'au premier choix de l'utilisateur
  const [picked, setPicked] = useState<string[] | null>(
    start.banks === undefined || start.banks === null || start.banks.length === 0
      ? null
      : start.banks.slice(0, MAX_BANKS),
  );
  const chosenBanks = picked ?? defaultBanks(roles, banks);
  const [recent] = useState(readRecentBanks);
  const startScenarios = knownScenarios(start.scenarios ?? [], scenarios);
  const [scenarioCodes, setScenarioCodes] = useState<string[]>(
    startScenarios.length > 0
      ? startScenarios.slice(0, MAX_COMBINED)
      : scenarios[0] === undefined
        ? []
        : [scenarios[0].code],
  );
  const [severity, setSeverity] = useState<Severity>(start.severity ?? "MODERATE");
  const stress = useStartStress();
  // Un test lancé avant de quitter la page se suit à nouveau en revenant (EXT-175)
  const runningJobId = useRunningStressJob();
  const { job, cancel, isCancelling } = useFollowedRiskJob(
    stress.jobId ?? runningJobId,
    stress.refresh,
  );
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const navigate = useNavigate();
  const readyRunId = job?.status === "SUCCEEDED" ? job.resultId : null;
  useEffect(() => {
    // Prêt : l'utilisateur est emmené dans l'espace de résultats de ce test (EXT-176)
    if (readyRunId !== null) {
      void navigate(resultsPath(readyRunId));
    }
  }, [readyRunId, navigate]);
  const canRun = user.hasPermission(RUN_PERMISSION);
  const blockedReason = !canRun
    ? "Votre rôle lit les stress tests publiés ; il ne lance pas de calcul."
    : chosenBanks.length === 0
      ? "Choisissez au moins une banque."
      : scenarioCodes.length === 0
        ? "Choisissez au moins un scénario."
        : isRunning
          ? "Un test est déjà en cours."
          : null;
  return {
    chosenBanks,
    setBanks: (values: string[]) => {
      setPicked(values.slice(0, MAX_BANKS));
    },
    recent,
    scenarioCodes,
    toggleScenario: (code: string, isPressed: boolean) => {
      setScenarioCodes(
        isPressed
          ? [...scenarioCodes, code].slice(-MAX_COMBINED)
          : scenarioCodes.filter((item) => item !== code),
      );
    },
    chosenScenarios: scenarios.filter((item) => scenarioCodes.includes(item.code)),
    severity,
    setSeverity,
    launch: () => {
      rememberBanks(chosenBanks);
      stress.start(chosenBanks, scenarioCodes, severity);
    },
    isStarting: stress.isStarting,
    problem: stress.problem,
    job,
    isRunning,
    cancel,
    isCancelling,
    blockedReason,
  };
}

export type StressLaunch = ReturnType<typeof useStressLaunch>;
