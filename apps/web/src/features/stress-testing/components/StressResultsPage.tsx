import { useParams } from "react-router";

import { formatDateTime, formatRate } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KeyFigures } from "@/shared/ui/KeyFigures";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useBanks } from "../hooks/useBanks";
import { useStressGuide } from "../hooks/useStressGuide";
import { useStressRun, useStressRuns } from "../hooks/useStressTests";
import { SEVERITY_LABELS } from "../utils/analyses";
import { runHeadline } from "../utils/launch-steps";
import { StressRunResult } from "./StressRunResult";

const RATE_DIGITS = 1;

/**
 * L'espace de résultats d'un stress test (EXT-176) : où l'on arrive quand le calcul est prêt, et
 * où l'on revient depuis Mes analyses. Le test en deux chiffres, puis verdict, indicateurs,
 * trajectoires, banques, sensibilités, sévérités et sources.
 */
export function StressResultsPage() {
  const { runId = "" } = useParams();
  const { run, problem, retry } = useStressRun(runId);
  const { banks } = useBanks();
  const { runs } = useStressRuns();
  // Le verdict lit les seuils du guide : attendu ici, il arrive avec le test au lieu de
  // remplacer son squelette après coup et de pousser toute la page (Lighthouse, 19/11/2026)
  const { hasAnswered: hasGuideAnswered } = useStressGuide();
  if (problem !== null) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Résultats du stress test"
          backLink={{ to: "/stress-testing", label: "Stress testing" }}
        />
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      </div>
    );
  }
  // Sans guide (erreur), le test s'affiche quand même ; seul le verdict attend. Pas l'état
  // d'erreur : il s'efface quand les écrans du test relancent le guide, et la page bouclerait
  if (run === null || !hasGuideAnswered) {
    return <Skeleton className="h-[60vh] w-full" />;
  }
  const headline = runHeadline(run.banks);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={run.scenarioName}
        isEntityTitle
        backLink={{ to: "/stress-testing", label: "Stress testing" }}
        badges={
          <>
            <DataBadge kind="simulated" />
            <span className="text-sm text-text-muted">
              Niveau {SEVERITY_LABELS[run.severity].toLowerCase()} ·{" "}
              {formatDateTime(run.computedAt)}
            </span>
          </>
        }
      />
      <KeyFigures
        label="Le test en chiffres"
        figures={[
          {
            label: "Solvabilité au plus bas",
            value:
              headline.lowestSolvency === null
                ? "—"
                : formatRate(headline.lowestSolvency, RATE_DIGITS),
            of: null,
          },
          {
            label: "Dans le rouge",
            value: String(headline.redCount),
            of: `sur ${String(headline.count)}`,
          },
        ]}
      />
      <StressRunResult
        run={run}
        banks={banks ?? []}
        isPublished={runs?.find((item) => item.id === run.id)?.isPublished === true}
      />
    </div>
  );
}
