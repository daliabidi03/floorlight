import { Play } from "lucide-react";

import {
  type CurrencyCode,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
} from "@/shared/i18n/format";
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

/** La vignette d'un scénario, carrée, à côté de ses chiffres. */
const SCENARIO_IMAGE_SIZE = 72;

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
      // Le résumé et l'inspiration derrière ⓘ : la carte garde l'objectif, la durée et le capital
      description={`${scenario.summary} ${scenario.inspiration}`}
      headingLevel={3}
      actions={<DataBadge kind={history === null ? "simulated" : "replay"} />}
    >
      {/* L'image du scénario (EXT-82, EXT-113) : la même que dans sa partie et ses actualités */}
      <div className="flex items-start gap-4">
        <ArchivePicture slug={scenarioImage(scenario.code)} size={SCENARIO_IMAGE_SIZE} />
        <dl className="grid min-w-0 flex-1 grid-cols-1 gap-2 text-sm sm:grid-cols-[9rem_1fr]">
          {history !== null && (
            <>
              <dt className="font-medium">Période réelle</dt>
              <dd>
                du {formatDate(history.firstDay)} au {formatDate(history.lastDay)}
              </dd>
            </>
          )}
          <dt className="font-medium">Objectif</dt>
          <dd>{scenario.objective.text}</dd>
          <dt className="font-medium">Durée</dt>
          <dd>{formatNumber(scenario.sessionCount, 0)} séances</dd>
          <dt className="font-medium">Capital de départ</dt>
          <dd>
            {formatMoney(scenario.capital, scenario.currency as CurrencyCode, 0)}, déjà investi
          </dd>
        </dl>
      </div>
      <div className="mt-4">
        <Button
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
      </div>
    </Card>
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
        description="Vous gérez un portefeuille déjà investi, séance par séance. Une crise réelle rejoue les cours qui ont eu lieu, ramenés à 100 ; un scénario inventé génère ses cours pour la partie."
      />
      <Notice tone="info" title="Argent du scénario">
        Le capital ne touche pas vos portefeuilles.
      </Notice>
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
        [
          {
            title: "Remonter le temps : les crises réelles",
            items: scenarios.filter((scenario) => (scenario.history ?? null) !== null),
          },
          {
            title: "Scénarios inventés",
            items: scenarios.filter((scenario) => (scenario.history ?? null) === null),
          },
        ]
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <section key={group.title} aria-label={group.title} className="flex flex-col gap-3">
              <h2 className="font-display text-xl text-text">{group.title}</h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {group.items.map((scenario) => (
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
            </section>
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
