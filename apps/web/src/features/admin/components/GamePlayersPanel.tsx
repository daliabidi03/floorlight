import { Settings2 } from "lucide-react";
import { useMemo, useState } from "react";

import { ALL_ROLES, ROLE_LABELS } from "@/features/auth/utils/roles";
import { formatDateTime, formatDuration, formatNumber } from "@/shared/i18n/format";
import type { PlayerFollowUpResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SelectField } from "@/shared/ui/SelectField";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useGamePlayers } from "../hooks/useGamePlayers";
import { GamePlayerDetail } from "./GamePlayerDetail";

type Activity = "all" | "played" | "never";

const ROLE_OPTIONS = [
  { value: "", label: "Tous les rôles" },
  ...ALL_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] ?? role })),
];

/** Les rôles d'un joueur en français (« Trader, Analyste »), jamais leur code. */
function rolesOf(player: PlayerFollowUpResponse): string {
  return player.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ");
}

const ACTIVITY_OPTIONS: { value: Activity; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "played", label: "A joué au moins une partie" },
  { value: "never", label: "N'a jamais joué" },
];

const NO_VALUE = "—";

function matches(player: PlayerFollowUpResponse, query: string, role: string, activity: Activity) {
  const name = player.displayName.toLocaleLowerCase("fr");
  if (query !== "" && !name.includes(query.toLocaleLowerCase("fr"))) {
    return false;
  }
  if (role !== "" && !player.roles.includes(role)) {
    return false;
  }
  if (activity === "played") {
    return player.attempts > 0;
  }
  return activity === "never" ? player.attempts === 0 : true;
}

/** La liste des joueurs : recherche par pseudonyme, filtres par rôle et activité, export CSV. */
export function GamePlayersPanel() {
  const { players, isLoading, error, retry } = useGamePlayers();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [activity, setActivity] = useState<Activity>("all");
  const [selected, setSelected] = useState<PlayerFollowUpResponse | null>(null);
  const shown = useMemo(
    () => (players ?? []).filter((player) => matches(player, query.trim(), role, activity)),
    [players, query, role, activity],
  );
  if (error !== null && players === null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  return (
    <Card>
      {/* Champs alignés par le bas : un libellé sur deux lignes (768 px) ne décale plus son champ */}
      <div className="mb-4 grid gap-4 md:grid-cols-3 md:items-end">
        <TextField
          label="Chercher un joueur"
          placeholder="Pseudonyme"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <SelectField
          label="Rôle"
          options={ROLE_OPTIONS}
          value={role}
          onChange={(event) => {
            setRole(event.target.value);
          }}
        />
        <SelectField
          label="Activité dans la Salle des jeux"
          options={ACTIVITY_OPTIONS}
          value={activity}
          onChange={(event) => {
            setActivity(event.target.value as Activity);
          }}
        />
      </div>
      {isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <DataTable
          caption="Joueurs"
          csvFileName="suivi-des-joueurs"
          getRowId={(player) => player.playerId}
          rows={shown}
          hasCardsOnPhone
          csvOnlyColumns={[{ header: "Rôles", value: rolesOf }]}
          emptyState={
            <EmptyState
              title="Aucun joueur ne correspond"
              description="Changez la recherche ou les filtres."
            />
          }
          columns={[
            {
              key: "player",
              header: "Joueur",
              render: (player) => (
                <span className="flex min-w-40 flex-col">
                  <span className="font-medium">{player.displayName}</span>
                  <span className="text-xs text-text-muted">
                    {rolesOf(player)}
                    {player.isDemo ? " · démonstration" : ""}
                  </span>
                </span>
              ),
              sortValue: (player) => player.displayName.toLocaleLowerCase("fr"),
              csvValue: (player) => player.displayName,
            },
            {
              key: "lessons",
              header: "Leçons lues",
              isNumeric: true,
              render: (player) => formatNumber(player.lessonsRead, 0),
              sortValue: (player) => player.lessonsRead,
              csvValue: (player) => String(player.lessonsRead),
            },
            {
              key: "levels",
              header: "Niveaux joués",
              isNumeric: true,
              render: (player) => formatNumber(player.levelsPlayed, 0),
              sortValue: (player) => player.levelsPlayed,
              csvValue: (player) => String(player.levelsPlayed),
            },
            {
              key: "attempts",
              header: "Tentatives",
              isNumeric: true,
              render: (player) => formatNumber(player.attempts, 0),
              sortValue: (player) => player.attempts,
              csvValue: (player) => String(player.attempts),
            },
            {
              key: "score",
              header: "Score",
              isNumeric: true,
              render: (player) => formatNumber(player.totalScore, 0),
              sortValue: (player) => player.totalScore,
              csvValue: (player) => String(player.totalScore),
            },
            {
              key: "reached",
              header: "Niveau atteint",
              render: (player) =>
                player.highestPassedPosition === null
                  ? NO_VALUE
                  : `Niveau ${String(player.highestPassedPosition)}`,
              sortValue: (player) => player.highestPassedPosition ?? 0,
              csvValue: (player) => player.highestPassedLevel ?? "",
            },
            {
              key: "time",
              header: "Temps passé",
              isNumeric: true,
              render: (player) => formatDuration(player.timeSpentSeconds),
              sortValue: (player) => player.timeSpentSeconds,
              csvValue: (player) => String(Math.round(player.timeSpentSeconds / 60)),
            },
            {
              key: "last",
              header: "Dernière activité",
              render: (player) =>
                player.lastActivityAt === null
                  ? NO_VALUE
                  : formatDateTime(player.lastActivityAt, timezone),
              sortValue: (player) => player.lastActivityAt ?? "",
              csvValue: (player) => player.lastActivityAt ?? "",
            },
            {
              key: "actions",
              header: "Actions",
              render: (player) => (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Settings2 size={16} aria-hidden="true" />}
                  onClick={() => {
                    setSelected(player);
                  }}
                >
                  Gérer <span className="sr-only">{player.displayName}</span>
                </Button>
              ),
            },
          ]}
        />
      )}
      <SidePanel
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
          }
        }}
        title={selected === null ? "Joueur" : selected.displayName}
        description="Ses niveaux tels qu'il les voit ; ouvrir ou fermer un niveau pour lui seul, ou remettre sa progression à zéro."
      >
        {selected !== null && <GamePlayerDetail playerId={selected.playerId} />}
      </SidePanel>
    </Card>
  );
}
