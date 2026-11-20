import { RotateCcw } from "lucide-react";
import { useParams } from "react-router";

import { formatDateTime, formatRate } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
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
import { relaunchPath } from "../utils/terminal";
import { verdictCounts } from "../utils/verdict";
import { RunView } from "./terminal/RunView";
import { TerminalHeader } from "./terminal/TerminalHeader";

const RATE_DIGITS = 1;

/**
 * L'espace de résultats d'un stress test (EXT-176), dans la grammaire du terminal (EXT-223) : où
 * l'on arrive quand le calcul est prêt, et où l'on revient depuis Mes analyses. Le test en trois
 * chiffres, puis le verdict et l'évolution, les pertes, la comparaison et les questions clés, l'espace
 * XAI et les données détaillées. Pas de configuration : « Relancer avec ces paramètres ».
 */
export function StressResultsPage() {
  const { runId = "" } = useParams();
  const { run, problem, retry } = useStressRun(runId);
  const { banks } = useBanks();
  const { runs } = useStressRuns();
  // Le verdict lit les seuils du guide : attendu ici, il arrive avec le test au lieu de
  // remplacer son squelette après coup et de pousser toute la page (Lighthouse, 19/11/2026)
  const { guide, hasAnswered: hasGuideAnswered } = useStressGuide();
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
  // Sans guide, pas de seuils : les deux comptes restent inconnus plutôt que devinés
  const counts = guide === null ? null : verdictCounts(run.banks, guide.indicators);
  const of = `sur ${String(run.banks.length)}`;
  return (
    <div className="flex flex-col gap-6">
      <TerminalHeader
        title={run.scenarioName}
        currentCrumb="Résultats"
        isEntityTitle
        run={{ id: run.id, name: run.scenarioName, computedAt: run.computedAt }}
        badges={
          <>
            <DataBadge kind="simulated" />
            <span className="text-sm text-text-muted">
              Niveau {SEVERITY_LABELS[run.severity].toLowerCase()} ·{" "}
              {formatDateTime(run.computedAt)}
            </span>
          </>
        }
        extraActions={
          <ButtonLink
            to={relaunchPath(run)}
            variant="secondary"
            size="sm"
            icon={<RotateCcw size={16} aria-hidden="true" />}
          >
            Relancer avec ces paramètres
          </ButtonLink>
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
          // Deux chiffres distincts (EXT-181) : « Dans le rouge » comptait aussi une banque qui résiste
          { label: "Fragiles", value: counts === null ? "—" : String(counts.fragile), of },
          { label: "À surveiller", value: counts === null ? "—" : String(counts.watched), of },
        ]}
      />
      <RunView
        key={run.id}
        run={run}
        banks={banks ?? []}
        isPublished={runs?.find((item) => item.id === run.id)?.isPublished === true}
      />
    </div>
  );
}
