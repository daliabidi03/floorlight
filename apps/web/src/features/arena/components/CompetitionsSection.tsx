import { Plus } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import {
  useCompetitionChanges,
  useCompetitions,
  useJoinCompetitionAction,
} from "../hooks/useCompetitions";
import { STATUS_ORDER } from "../utils/competition-text";
import { CompetitionCard } from "./CompetitionCard";
import { CompetitionEditorModal } from "./CompetitionEditorModal";
import { ScoreExplanation } from "./ScoreExplanation";

/** Ceux qui se jouent d'abord, puis ceux qui arrivent, puis les terminés ; chacun par date de début. */
function inListOrder(competitions: CompetitionResponse[]): CompetitionResponse[] {
  return [...competitions].sort(
    (first, second) =>
      STATUS_ORDER.indexOf(first.status) - STATUS_ORDER.indexOf(second.status) ||
      first.startsAt.localeCompare(second.startsAt),
  );
}

/** `/arena?nouveau=concours` ouvre l'éditeur d'un nouveau concours (action rapide, EXT-126). */
const NEW_PARAMETER = "nouveau";
const NEW_COMPETITION = "concours";

/** L'éditeur : fermé, ouvert pour un nouveau concours (null) ou pour en modifier un. */
type Editing = { competition: CompetitionResponse | null } | null;

/**
 * Les concours de l'Arène (FOR-06, ADR-026) : chacun avec son portefeuille dédié, ses dates, ses
 * règles et un classement ajusté au risque. Le formateur les écrit ici (D4).
 */
export function CompetitionsSection() {
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("competition:manage");
  const canJoin = hasPermission("order:place");
  const { competitions, error, retry } = useCompetitions();
  const join = useJoinCompetitionAction();
  const [params] = useSearchParams();
  const [editing, setEditing] = useState<Editing>(() =>
    canManage && params.get(NEW_PARAMETER) === NEW_COMPETITION ? { competition: null } : null,
  );
  const changes = useCompetitionChanges(() => {
    setEditing(null);
  });
  const openEditor = (competition: CompetitionResponse | null) => {
    changes.reset();
    setEditing({ competition });
  };
  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <div className="flex justify-end">
          <Button
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => {
              openEditor(null);
            }}
          >
            Nouveau concours
          </Button>
        </div>
      )}
      {!canJoin && (
        <Notice tone="info" title="Vous suivez les concours sans y concourir">
          Concourir, c'est trader le portefeuille dédié pendant le concours : l'inscription est
          réservée aux comptes qui passent des ordres. Les classements restent ouverts.
        </Notice>
      )}
      {join.problem !== null && (
        <Notice tone="warning" title="Inscription impossible">
          {join.problem}
        </Notice>
      )}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_24rem]">
        <section aria-label="Concours" className="flex flex-col gap-4">
          {error !== null ? (
            <ErrorState message={toProblem(error).detail} onRetry={retry} />
          ) : competitions === null ? (
            <div aria-busy="true" className="flex flex-col gap-4">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : competitions.length === 0 ? (
            <EmptyState
              image="joueurs-d-echecs"
              title="Aucun concours pour l'instant"
              description={
                canManage
                  ? "Écrivez le premier avec « Nouveau concours » : titre, règles, dates et capital."
                  : "Quand un formateur en ouvrira un, il apparaîtra ici, avec ses dates et ses règles."
              }
            />
          ) : (
            inListOrder(competitions).map((competition) => (
              <CompetitionCard
                key={competition.id}
                competition={competition}
                canJoin={canJoin}
                isJoining={join.joiningId === competition.id}
                onJoin={() => {
                  join.join(competition.id);
                }}
                onEdit={
                  canManage
                    ? () => {
                        openEditor(competition);
                      }
                    : null
                }
              />
            ))
          )}
        </section>
        <ScoreExplanation />
      </div>
      {editing !== null && (
        <CompetitionEditorModal
          competition={editing.competition}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setEditing(null);
            }
          }}
          onSave={(request) => {
            changes.save(request, editing.competition?.id ?? null);
          }}
          isSaving={changes.isSaving}
          problem={changes.problem}
        />
      )}
    </div>
  );
}
