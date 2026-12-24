import { Pencil, Plus } from "lucide-react";
import { useState } from "react";

import { formatDateTime, formatNumber, formatPercent } from "@/shared/i18n/format";
import type { AdminScenarioSummaryResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { StatusPill } from "@/shared/ui/StatusPill";
import { TextField } from "@/shared/ui/TextField";

import {
  useManagedScenario,
  useManagedScenarios,
  useScenarioChanges,
} from "../hooks/useManagedScenarios";
import { ArchiveButton } from "./ArchiveButton";
import { ScenarioEditorModal } from "./ScenarioEditorModal";

/** Ce que l'on édite : un scénario existant, ou un nouveau, à partir d'un existant. */
interface Editing {
  sourceCode: string;
  isNew: boolean;
}

/**
 * Scénarios de marché (ADM-10, ADR-025 D6) : la liste, archivés compris, avec leurs parties ;
 * chercher, écrire un nouveau scénario à partir d'un existant, modifier, archiver ou rétablir.
 * Réservé au formateur et à l'administrateur ; chaque changement est inscrit au journal d'audit.
 */
export function MarketScenariosPage() {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const list = useManagedScenarios(query);
  const source = useManagedScenario(editing?.sourceCode ?? null);
  const changes = useScenarioChanges(() => {
    setEditing(null);
  });
  const first = list.scenarios?.[0];
  const open = (next: Editing) => {
    changes.reset();
    setEditing(next);
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Scénarios de marché"
        description="Un scénario archivé ne se lance plus ; ses parties restent lisibles."
        actions={
          first !== undefined && (
            <Button
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => {
                open({ sourceCode: first.code, isNew: true });
              }}
            >
              Nouveau scénario
            </Button>
          )
        }
      />
      {changes.problem !== null && editing === null && (
        <Notice tone="error" title="Changement refusé">
          {changes.problem}
        </Notice>
      )}
      <Card>
        <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="max-w-sm md:flex-1">
            <TextField
              label="Chercher un scénario"
              placeholder="Code ou titre : krach, liquidité…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          {/* Ce qu'« Archiver » fait, dit une fois au-dessus de la liste (EXT-242) */}
          <p className="text-sm text-text-muted md:max-w-md">
            Un scénario archivé n'est plus proposé aux joueurs ; ses parties restent.
          </p>
        </div>
        {list.scenarios !== null ? (
          <DataTable<AdminScenarioSummaryResponse>
            caption="Scénarios de marché"
            hasCardsOnPhone
            rows={list.scenarios}
            getRowId={(scenario) => scenario.code}
            csvFileName="scenarios-de-marche.csv"
            emptyState={
              <EmptyState
                title="Aucun scénario ne correspond"
                description="Cherchez par code (krach) ou par un mot du titre (liquidité)."
              />
            }
            columns={[
              {
                key: "title",
                header: "Scénario",
                render: (scenario) => (
                  // Le titre seul : le code interne (« crise-2008 ») ne dit rien de plus (EXT-242)
                  <span className="flex min-w-48 flex-col">
                    <span className="font-medium">{scenario.title}</span>
                    <span className="text-xs text-text-muted">{scenario.objectiveText}</span>
                  </span>
                ),
                sortValue: (scenario) => scenario.title,
                csvValue: (scenario) => `${scenario.title} : ${scenario.objectiveText}`,
              },
              {
                key: "shock",
                header: "Choc",
                render: (scenario) =>
                  scenario.shockAsset === null || scenario.shockMove === null ? (
                    <span className="text-text-muted">
                      {scenario.isHistorical ? "Cours réels" : "Aucune baisse"}
                    </span>
                  ) : (
                    <span className="flex flex-col">
                      <span className="font-numeric text-loss-text">
                        {formatPercent(scenario.shockMove, 0)}
                      </span>
                      <span className="text-xs text-text-muted">{scenario.shockAsset}</span>
                    </span>
                  ),
                sortValue: (scenario) => scenario.shockMove ?? 0,
                csvValue: (scenario) => String(scenario.shockMove ?? ""),
              },
              {
                key: "sessions",
                header: "Durée",
                isNumeric: true,
                render: (scenario) => (
                  <span className="whitespace-nowrap">
                    {formatNumber(scenario.sessionCount, 0)} séances
                  </span>
                ),
                sortValue: (scenario) => scenario.sessionCount,
                csvValue: (scenario) => String(scenario.sessionCount),
              },
              {
                key: "scope",
                header: "Portée",
                render: (scenario) => (
                  <span className="whitespace-nowrap" title={scenario.assetNames.join(", ")}>
                    {String(scenario.assetNames.length)}{" "}
                    {scenario.assetNames.length > 1 ? "actifs" : "actif"}
                  </span>
                ),
                csvValue: (scenario) => scenario.assetNames.join(", "),
              },
              {
                key: "runs",
                header: "Parties",
                isNumeric: true,
                render: (scenario) => formatNumber(scenario.runCount, 0),
                sortValue: (scenario) => scenario.runCount,
                csvValue: (scenario) => String(scenario.runCount),
              },
              {
                key: "status",
                header: "État",
                // Une pastille d'état, comme les autres tableaux (EXT-243, jury)
                render: (scenario) =>
                  scenario.isArchived ? (
                    <StatusPill tone="neutral">Archivé</StatusPill>
                  ) : (
                    <StatusPill tone="positive">Jouable</StatusPill>
                  ),
                sortValue: (scenario) => (scenario.isArchived ? 1 : 0),
                csvValue: (scenario) => (scenario.isArchived ? "Archivé" : "Jouable"),
              },
              {
                key: "updatedAt",
                header: "Modifié le",
                render: (scenario) => formatDateTime(scenario.updatedAt),
                sortValue: (scenario) => scenario.updatedAt,
                csvValue: (scenario) => scenario.updatedAt,
              },
              {
                key: "actions",
                header: "Actions",
                render: (scenario) => (
                  <span className="flex flex-wrap gap-1">
                    {!scenario.isHistorical && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Pencil size={16} aria-hidden="true" />}
                        aria-label={`Modifier ${scenario.title}`}
                        onClick={() => {
                          open({ sourceCode: scenario.code, isNew: false });
                        }}
                      >
                        Modifier
                      </Button>
                    )}
                    <ArchiveButton
                      isActive={!scenario.isArchived}
                      target={scenario.title}
                      isPending={changes.pendingStatusCode === scenario.code}
                      onToggle={() => {
                        changes.setArchived(scenario.code, !scenario.isArchived);
                      }}
                    />
                  </span>
                ),
              },
            ]}
          />
        ) : list.error !== null ? (
          <ErrorState message={toProblem(list.error).detail} onRetry={list.retry} />
        ) : (
          <Skeleton className="h-48" />
        )}
      </Card>
      {editing !== null && source.scenario !== null && (
        <ScenarioEditorModal
          key={`${editing.sourceCode}-${String(editing.isNew)}`}
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setEditing(null);
            }
          }}
          initial={source.scenario.definition}
          existingCode={editing.isNew ? null : editing.sourceCode}
          onSave={(definition) => {
            changes.save(definition, editing.isNew ? null : editing.sourceCode);
          }}
          isSaving={changes.isSaving}
          problem={changes.problem}
        />
      )}
    </div>
  );
}
