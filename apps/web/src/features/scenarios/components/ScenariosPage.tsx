import { Play } from "lucide-react";
import { useState } from "react";

import { type CurrencyCode, formatDateTime, formatMoney, formatNumber } from "@/shared/i18n/format";
import type {
  ScenarioResponse,
  ScenarioRunSummaryResponse,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { ArchivePicture } from "@/shared/ui/ArchivePicture";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useScenarios } from "../hooks/useScenarios";
import { useStartScenarioRun } from "../hooks/useStartScenarioRun";
import { scenarioImage } from "../utils/scenario-images";
import { scenarioRunPath } from "../utils/scenario-paths";
import { progressText, runOutcomeText } from "../utils/scenario-text";

/** La vignette d'un scénario, carrée, à côté de son titre. */
const SCENARIO_IMAGE_SIZE = 56;
/** Les scénarios inventés montrés d'abord ; les autres s'ouvrent d'un clic. */
const SHOWN_FIRST = 6;

function ScenarioCard({
  scenario,
  onStart,
  isStarting,
}: {
  scenario: ScenarioResponse;
  onStart: () => void;
  isStarting: boolean;
}) {
  const history = scenario.history ?? null;
  return (
    <Card
      isContent
      title={scenario.title}
      // Le résumé et l'inspiration derrière ⓘ : la carte garde l'objectif et la durée
      description={`${scenario.summary} ${scenario.inspiration}`}
      headingLevel={3}
      className="flex flex-col"
    >
      {/* L'image du scénario (EXT-82, EXT-113) : la même que dans sa partie et ses actualités */}
      <div className="flex flex-1 items-start gap-4">
        <ArchivePicture slug={scenarioImage(scenario.code)} size={SCENARIO_IMAGE_SIZE} />
        <div className="min-w-0 text-sm">
          <p className="text-text">{scenario.objective.text}</p>
          <p className="mt-1 text-text-muted">
            {formatNumber(scenario.sessionCount, 0)} séances
            {history !== null && ` · ${history.firstDay.slice(0, 4)}`} ·{" "}
            {formatMoney(scenario.capital, scenario.currency as CurrencyCode, 0)} fictifs
          </p>
        </div>
      </div>
      <Button
        className="mt-4 w-full"
        variant="secondary"
        onClick={onStart}
        disabled={isStarting}
        icon={<Play size={16} aria-hidden="true" />}
      >
        {isStarting ? (
          "Préparation…"
        ) : (
          <>
            Jouer <span className="sr-only">{scenario.title}</span>
          </>
        )}
      </Button>
    </Card>
  );
}

/** Un groupe de scénarios : la nature de ses cours se dit une fois, à côté de son titre. */
function ScenarioGroup({
  title,
  kind,
  items,
  start,
}: {
  title: string;
  kind: "replay" | "simulated";
  items: ScenarioResponse[];
  start: ReturnType<typeof useStartScenarioRun>;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const hiddenCount = isExpanded ? 0 : Math.max(0, items.length - SHOWN_FIRST);
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-text">{title}</h2>
        <DataBadge kind={kind} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.slice(0, items.length - hiddenCount).map((scenario) => (
          <ScenarioCard
            key={scenario.code}
            scenario={scenario}
            onStart={() => {
              start.start(scenario.code);
            }}
            isStarting={start.startingCode === scenario.code}
          />
        ))}
      </div>
      {hiddenCount > 0 && (
        <Button
          variant="secondary"
          className="self-center"
          onClick={() => {
            setIsExpanded(true);
          }}
        >
          {hiddenCount === 1
            ? "Voir 1 autre scénario"
            : `Voir ${String(hiddenCount)} autres scénarios`}
        </Button>
      )}
    </section>
  );
}

function RunsTable({ runs }: { runs: ScenarioRunSummaryResponse[] }) {
  return (
    <DataTable<ScenarioRunSummaryResponse>
      caption="Mes parties"
      rows={runs}
      getRowId={(run) => run.id}
      csvFileName="mes-parties-de-scenarios.csv"
      emptyState={
        <EmptyState
          title="Aucune partie pour l'instant"
          description="Choisissez un scénario ci-dessus : vos parties, en cours ou terminées, se rangent ici."
        />
      }
      columns={[
        {
          key: "scenario",
          header: "Scénario",
          render: (run) => run.scenarioTitle,
          sortValue: (run) => run.scenarioTitle,
          csvValue: (run) => run.scenarioTitle,
        },
        {
          key: "progress",
          header: "Avancement",
          render: (run) => progressText(run),
          sortValue: (run) => run.step,
          csvValue: (run) => progressText(run),
        },
        {
          key: "outcome",
          header: "Résultat",
          render: (run) => runOutcomeText(run),
          sortValue: (run) => run.finalReturn ?? -Infinity,
          csvValue: (run) => runOutcomeText(run),
        },
        {
          key: "startedAt",
          header: "Commencée le",
          render: (run) => formatDateTime(run.startedAt),
          sortValue: (run) => run.startedAt,
          csvValue: (run) => run.startedAt,
        },
        {
          key: "open",
          header: "Ouvrir",
          render: (run) => (
            <ButtonLink to={scenarioRunPath(run.id)} variant="secondary" size="sm">
              {run.status === "FINISHED" ? "Revoir le débriefing" : "Reprendre"}{" "}
              <span className="sr-only">{run.scenarioTitle}</span>
            </ButtonLink>
          ),
        },
      ]}
    />
  );
}

/**
 * Scénarios de marché (FOR-05, ADR-025) : cinq situations à jouer (krach, hausse des taux, bulle,
 * flash crash, crise de liquidité), chacune avec son objectif, sa durée et son débriefing ; puis
 * mes parties, à reprendre ou à revoir.
 */
export function ScenariosPage() {
  const { scenarios, runs, error, runsError, retry } = useScenarios();
  const start = useStartScenarioRun();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Scénarios de marché"
        description="Vous gérez un portefeuille déjà investi, séance par séance. Ce capital fictif ne touche pas vos portefeuilles. Une crise réelle rejoue les cours qui ont eu lieu, ramenés à 100 ; un scénario inventé génère ses cours pour la partie."
      />
      {start.problem !== null && (
        <Notice tone="warning" title="Partie impossible à commencer">
          {start.problem}
        </Notice>
      )}
      {error !== null ? (
        <ErrorState message={toProblem(error).detail} onRetry={retry} />
      ) : scenarios === null ? (
        <div aria-busy="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : scenarios.length === 0 ? (
        <EmptyState
          title="Aucun scénario jouable"
          description="Un formateur peut en écrire depuis la console d'administration."
        />
      ) : (
        (
          [
            {
              title: "Crises réelles",
              kind: "replay",
              items: scenarios.filter((scenario) => (scenario.history ?? null) !== null),
            },
            {
              title: "Scénarios inventés",
              kind: "simulated",
              items: scenarios.filter((scenario) => (scenario.history ?? null) === null),
            },
          ] as const
        )
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <ScenarioGroup
              key={group.title}
              title={group.title}
              kind={group.kind}
              items={group.items}
              start={start}
            />
          ))
      )}
      {/* Après les scénarios : leur arrivée ne pousse rien vers le bas pendant le chargement */}
      {(scenarios !== null || error !== null) && (
        <Card title="Mes parties" headingLevel={2}>
          {runs !== null ? (
            <RunsTable runs={runs} />
          ) : runsError !== null ? (
            <ErrorState message="Vos parties sont indisponibles pour le moment." onRetry={retry} />
          ) : (
            <Skeleton className="h-32" />
          )}
        </Card>
      )}
    </div>
  );
}
