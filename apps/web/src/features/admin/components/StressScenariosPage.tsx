import { CopyPlus, Pencil, Plus } from "lucide-react";
import { useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { yearSpan } from "@/features/stress-testing/utils/stress-results";
import type { ManagedScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { BackLink } from "@/shared/ui/BackLink";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useManagedStressScenarios, useStressScenarioChanges } from "../hooks/useStressAdmin";
import { ArchiveButton } from "./ArchiveButton";
import { ScenariosAndThresholdsGuide } from "./ScenariosAndThresholdsGuide";
import { type EditedStressScenario, StressScenarioModal } from "./StressScenarioModal";
import { StressThresholdsCard } from "./StressThresholdsCard";

const KIND_LABELS: Record<string, string> = {
  PREDEFINED: "Modèle",
  HISTORICAL: "Crise rejouée",
  SHARED: "Partagé",
};
const SHARED = "SHARED";
/** Écrire les scénarios partagés et les seuils : l'administration seule (EXT-123, ADR-086). */
const STRESS_SCENARIO_MANAGE = "stress_scenario:manage";

function stateText(scenario: ManagedScenarioResponse): string {
  return scenario.isArchived ? "Archivé" : "Disponible";
}

/**
 * Scénarios de stress et seuils (ADM-05, ST-MDL-04, ADR-037 D10) : chercher, publier pour tous les
 * analystes, modifier un scénario partagé, archiver ou réactiver, régler les seuils. Un modèle ou
 * une crise rejouée ne se réécrit pas : on en repart. Chaque action entre au journal d'audit.
 * L'analyste lit la page sans rien y changer (EXT-123) : les actions demandent l'écriture.
 */
export function StressScenariosPage() {
  const canChange = useCurrentUser().hasPermission(STRESS_SCENARIO_MANAGE);
  const [query, setQuery] = useState("");
  const [edited, setEdited] = useState<EditedStressScenario | null>(null);
  const list = useManagedStressScenarios(query);
  const changes = useStressScenarioChanges(() => undefined);
  const actions: DataTableColumn<ManagedScenarioResponse> = {
    key: "actions",
    header: "Actions",
    render: (scenario) => (
      <span className="flex flex-wrap items-center gap-1">
        {scenario.kind === SHARED ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<Pencil size={16} aria-hidden="true" />}
            aria-label={`Modifier ${scenario.name}`}
            onClick={() => {
              setEdited({ source: scenario, isNew: false });
            }}
          >
            Modifier
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon={<CopyPlus size={16} aria-hidden="true" />}
            aria-label={`En partir : ${scenario.name}`}
            onClick={() => {
              setEdited({ source: scenario, isNew: true });
            }}
          >
            En partir
          </Button>
        )}
        <ArchiveButton
          isActive={!scenario.isArchived}
          target={scenario.name}
          isPending={changes.pendingStatusCode === scenario.code}
          onToggle={() => {
            changes.setArchived(scenario.code, !scenario.isArchived);
          }}
        />
      </span>
    ),
  };
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/stress-testing" label="Stress testing" />
      <PageHeader
        title="Scénarios et seuils"
        actions={
          canChange && (
            <Button
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => {
                setEdited({ source: null, isNew: true });
              }}
            >
              Publier un scénario
            </Button>
          )
        }
      />
      {!canChange && (
        <p className="text-sm text-text-muted">
          <span className="font-medium text-text">Lecture seule</span> : seule l'administration
          change les scénarios et les seuils.
        </p>
      )}
      <StressThresholdsCard canChange={canChange} />
      {changes.problem !== null && (
        <Notice tone="error" title="Changement refusé">
          {changes.problem}
        </Notice>
      )}
      <Card title="Scénarios">
        <div className="mb-4 max-w-sm">
          <TextField
            label="Chercher un scénario"
            placeholder="Récession, crise de 2008…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </div>
        {list.scenarios !== null && (
          <DataTable<ManagedScenarioResponse>
            caption="Scénarios de stress"
            rows={list.scenarios}
            getRowId={(scenario) => scenario.code}
            csvFileName="scenarios-de-stress.csv"
            pageSize={12}
            hasCardsOnPhone
            emptyState={
              <EmptyState
                title="Aucun scénario ne correspond"
                description="Cherchez un mot du nom : récession, taux, crise."
              />
            }
            columns={[
              {
                key: "name",
                header: "Scénario",
                // D'où viennent ses valeurs, sous son nom (EXT-71)
                render: (scenario) => (
                  <span className="flex max-w-md flex-col gap-0.5">
                    <span className="font-medium text-text">{scenario.name}</span>
                    <span className="text-xs text-text-muted">{scenario.rationale}</span>
                  </span>
                ),
                sortValue: (scenario) => scenario.name,
                csvValue: (scenario) => `${scenario.name} : ${scenario.rationale}`,
              },
              {
                key: "kind",
                header: "Origine",
                render: (scenario) => KIND_LABELS[scenario.kind] ?? scenario.kind,
                csvValue: (scenario) => KIND_LABELS[scenario.kind] ?? scenario.kind,
              },
              {
                key: "horizon",
                header: "Années",
                render: (scenario) => yearSpan(scenario.years),
                sortValue: (scenario) => scenario.horizon,
                csvValue: (scenario) => yearSpan(scenario.years),
              },
              {
                key: "shocks",
                header: "Chocs",
                isNumeric: true,
                render: (scenario) => String(scenario.shocks.length),
                sortValue: (scenario) => scenario.shocks.length,
                csvValue: (scenario) => String(scenario.shocks.length),
              },
              {
                key: "state",
                header: "État",
                render: stateText,
                csvValue: stateText,
              },
              ...(canChange ? [actions] : []),
            ]}
          />
        )}
        {list.problem !== null && (
          <ErrorState
            message={list.problem.detail}
            correlationId={list.problem.correlationId}
            onRetry={list.retry}
          />
        )}
        {list.scenarios === null && list.problem === null && <Skeleton className="h-48 w-full" />}
      </Card>
      {/* Le mode d'emploi après les valeurs : elles tiennent dans le premier écran */}
      <FoldedPanel title="Comprendre cet écran">
        <ScenariosAndThresholdsGuide />
      </FoldedPanel>
      {edited !== null && (
        <StressScenarioModal
          edited={edited}
          onClose={() => {
            setEdited(null);
          }}
        />
      )}
    </div>
  );
}
