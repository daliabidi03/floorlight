import { useState } from "react";

import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { ManagedLevelResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useManagedGameLevels } from "../hooks/useGamePlayers";
import { GameLevelSettingsModal } from "./GameLevelSettingsModal";

const SCENARIO_VALUE = "du scénario";

/** Les niveaux et leurs réglages : activé, perte autorisée, capital et durée (EXT-49). */
export function GameLevelsPanel() {
  const { levels, isLoading, error, retry } = useManagedGameLevels();
  const [editing, setEditing] = useState<ManagedLevelResponse | null>(null);
  if (error !== null && levels === null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  return (
    <Card>
      {isLoading || levels === null ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <DataTable
          caption="Niveaux de la Salle des jeux"
          csvFileName="niveaux-salle-des-jeux"
          getRowId={(level) => level.code}
          rows={levels}
          emptyState={<EmptyState title="Aucun niveau" description="La Salle des jeux est vide." />}
          columns={[
            {
              key: "position",
              header: "N°",
              isNumeric: true,
              render: (level) => String(level.position),
              sortValue: (level) => level.position,
              csvValue: (level) => String(level.position),
            },
            {
              key: "title",
              header: "Niveau",
              render: (level) => (
                <span className="flex flex-col">
                  <span className="font-medium">{level.title}</span>
                  <span className="text-xs text-text-muted">
                    Chapitre {level.chapter} · {level.natureLabel}
                  </span>
                </span>
              ),
              csvValue: (level) => level.title,
            },
            {
              key: "enabled",
              header: "État",
              render: (level) => (level.isEnabled ? "Activé" : "Désactivé"),
              csvValue: (level) => (level.isEnabled ? "activé" : "désactivé"),
            },
            {
              key: "loss",
              header: "Perte autorisée",
              isNumeric: true,
              render: (level) => formatRate(level.maxDrawdown, 0),
              sortValue: (level) => level.maxDrawdown,
              csvValue: (level) => String(level.maxDrawdown),
            },
            {
              key: "capital",
              header: "Capital (USD)",
              isNumeric: true,
              render: (level) =>
                level.capital === null
                  ? `${formatNumber(level.scenarioCapital, 0)} (${SCENARIO_VALUE})`
                  : formatNumber(level.capital, 0),
              csvValue: (level) => level.capital ?? level.scenarioCapital,
            },
            {
              key: "sessions",
              header: "Durée",
              isNumeric: true,
              render: (level) =>
                level.sessionCount === null
                  ? `${String(level.scenarioSessionCount)} séances (${SCENARIO_VALUE})`
                  : `${String(level.sessionCount)} séances`,
              csvValue: (level) => String(level.sessionCount ?? level.scenarioSessionCount),
            },
            {
              key: "players",
              header: "Joueurs",
              isNumeric: true,
              render: (level) => formatNumber(level.players, 0),
              sortValue: (level) => level.players,
              csvValue: (level) => String(level.players),
            },
            {
              key: "passes",
              header: "Réussites",
              isNumeric: true,
              render: (level) => formatNumber(level.passes, 0),
              sortValue: (level) => level.passes,
              csvValue: (level) => String(level.passes),
            },
            {
              key: "actions",
              header: "Actions",
              render: (level) => (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditing(level);
                  }}
                >
                  Régler <span className="sr-only">le niveau {level.position}</span>
                </Button>
              ),
            },
          ]}
        />
      )}
      {editing !== null && (
        <GameLevelSettingsModal
          level={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </Card>
  );
}
