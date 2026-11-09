import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { PlayerLevelResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useGamePlayerLevels, useGameRoomChanges } from "../hooks/useGamePlayers";

const ACCESS_OPTIONS = [
  { value: "order", label: "Selon ses réussites" },
  { value: "open", label: "Ouvert pour lui" },
  { value: "closed", label: "Fermé pour lui" },
];

function accessValueOf(level: PlayerLevelResponse): string {
  if (level.access === null) {
    return "order";
  }
  return level.access ? "open" : "closed";
}

function stateOf(level: PlayerLevelResponse): string {
  if (!level.isEnabled) {
    return "Désactivé pour tous";
  }
  if (level.isPassed) {
    return "Réussi";
  }
  return level.isOpen ? "Ouvert" : "Fermé";
}

/** Les niveaux d'un joueur, l'accès de chacun pour lui, et la remise à zéro de sa progression. */
export function GamePlayerDetail({ playerId }: { playerId: string }) {
  const { player, isLoading, error, retry } = useGamePlayerLevels(playerId);
  const changes = useGameRoomChanges();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [isConfirming, setIsConfirming] = useState(false);
  if (error !== null && player === null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  if (isLoading || player === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-text-muted">Score cumulé</dt>
          <dd className="font-numeric text-lg">{formatNumber(player.totalScore, 0)}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Niveaux réussis</dt>
          <dd className="font-numeric text-lg">{formatNumber(player.passedLevels, 0)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-text-muted">Dernière remise à zéro</dt>
          <dd>
            {player.progressResetAt === null
              ? "Jamais"
              : formatDateTime(player.progressResetAt, timezone)}
          </dd>
        </div>
      </dl>
      {changes.problem !== null && (
        <Notice tone="error" title="Changement refusé">
          {changes.problem}
        </Notice>
      )}
      <ol className="flex flex-col divide-y divide-border">
        {player.levels.map((level) => (
          <li key={level.code} className="flex flex-col gap-2 py-3 first:pt-0">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">
                <span className="font-numeric text-text-muted">{level.position}.</span>{" "}
                {level.title}
              </p>
              <p className="shrink-0 text-sm text-text-muted">{stateOf(level)}</p>
            </div>
            <p className="text-xs text-text-muted">
              {level.natureLabel} · {formatNumber(level.attempts, 0)} tentative
              {level.attempts > 1 ? "s" : ""}
              {level.bestScore === null
                ? ""
                : ` · meilleur score ${formatNumber(level.bestScore, 0)}`}
            </p>
            <SelectField
              label={`Accès au niveau ${String(level.position)} pour ce joueur`}
              options={ACCESS_OPTIONS}
              value={accessValueOf(level)}
              disabled={changes.isSaving}
              onChange={(event) => {
                const choice = event.target.value;
                changes.setAccess(
                  playerId,
                  level.code,
                  choice === "order" ? null : choice === "open",
                );
              }}
            />
          </li>
        ))}
      </ol>
      <Modal
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Remettre sa progression à zéro ?"
        description="Ses niveaux réussis, son score et son classement repartent de zéro. Ses parties restent enregistrées, sans compter ; l'action est inscrite au journal d'audit."
        trigger={
          <Button variant="secondary" icon={<RotateCcw size={16} aria-hidden="true" />}>
            Remettre la progression à zéro
          </Button>
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setIsConfirming(false);
              }}
            >
              Annuler
            </Button>
            <Button
              variant="danger"
              disabled={changes.isSaving}
              onClick={() => {
                changes.resetProgress(playerId, () => {
                  setIsConfirming(false);
                });
              }}
            >
              Remettre à zéro
            </Button>
          </>
        }
      />
    </div>
  );
}
