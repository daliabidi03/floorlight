import { Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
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
  useCompetitionNotices,
  type useCompetitions,
  useJoinCompetitionAction,
} from "../hooks/useCompetitions";
import {
  byMonth,
  primaryActionOf,
  SIMULATION_NOTE,
  standingCompetitionOf,
} from "../utils/competition-text";
import { CompetitionCard } from "./CompetitionCard";
import { CompetitionEditorModal } from "./CompetitionEditorModal";
import { ParticipationStatus } from "./ParticipationStatus";
import { PrivateCompetitionPanel } from "./PrivateCompetitionPanel";
import { ScoreExplanation } from "./ScoreExplanation";

/** Les terminés, du plus récent au plus ancien : l'historique des concours (EXT-156). */
function pastOnes(competitions: CompetitionResponse[]): CompetitionResponse[] {
  return competitions
    .filter((competition) => competition.status === "FINISHED")
    .sort((first, second) => second.endsAt.localeCompare(first.endsAt));
}

/** `/arena?nouveau=concours` ouvre l'éditeur d'un nouveau concours (action rapide, EXT-126). */
const NEW_PARAMETER = "nouveau";
const NEW_COMPETITION = "concours";

/** L'éditeur : fermé, ouvert pour un nouveau concours (null) ou pour en modifier un. */
type Editing = { competition: CompetitionResponse | null } | null;

/**
 * Les concours de l'Arène (FOR-06, ADR-026) : chacun avec son portefeuille dédié, ses dates, ses
 * règles et un classement ajusté au risque. Le formateur les écrit ici (D4). `guide` : les étapes
 * d'un concours, montrées à côté de la liste.
 */
export function CompetitionsSection({
  competitionList,
  guide = null,
  explanation = null,
}: {
  competitionList: ReturnType<typeof useCompetitions>;
  guide?: ReactNode;
  explanation?: ReactNode;
}) {
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("competition:manage");
  const canJoin = hasPermission("order:place");
  const { competitions, error, retry } = competitionList;
  const join = useJoinCompetitionAction();
  const notices = useCompetitionNotices();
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
  const primary = competitions === null ? null : primaryActionOf(competitions, canJoin);
  const inBand = competitions === null ? null : standingCompetitionOf(competitions);
  const renderCard = (competition: CompetitionResponse) => (
    <CompetitionCard
      key={competition.id}
      competition={competition}
      // Trader : le bouton plein est dans le bandeau de participation ; s'inscrire : sur la carte
      isPrimary={primary?.kind === "JOIN" && primary.competitionId === competition.id}
      isInStandingBand={competition.id === inBand?.id}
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
      onPublish={
        canManage
          ? () => {
              notices.publish(competition.id);
            }
          : null
      }
      isPublishing={notices.publishingId === competition.id}
    />
  );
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
      {/* Mon statut de participation, en tête de l'onglet : il lit la même liste et arrive avec
          elle. Sa place est réservée pendant la lecture, à sa hauteur selon la largeur : arrivé
          après le squelette de la liste, il la poussait de 200 px sur téléphone (décalage de
          0,10 mesuré, EXT-241) */}
      {canJoin &&
        (competitions !== null ? (
          <ParticipationStatus />
        ) : (
          error === null && (
            <div data-participation-placeholder="" aria-hidden="true">
              <Skeleton className="h-44 w-full sm:h-32 lg:h-[8.5rem] xl:h-[4.5rem]" />
            </div>
          )
        ))}
      {!canJoin && (
        <Notice tone="info" title="Vous suivez les concours sans y concourir">
          Concourir, c'est trader le portefeuille dédié pendant le concours : l'inscription est
          réservée aux comptes qui passent des ordres. Les classements restent ouverts.
        </Notice>
      )}
      {notices.problem !== null && (
        <Notice tone="warning" title="Publication impossible">
          {notices.problem}
        </Notice>
      )}
      {join.problem !== null && (
        <Notice tone="warning" title="Inscription impossible">
          {join.problem}
        </Notice>
      )}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="flex min-w-0 flex-col gap-4">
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
                title="Aucun concours pour l'instant"
                description={
                  canManage
                    ? "Écrivez le premier avec « Nouveau concours » : titre, règles, dates et capital."
                    : "Quand un formateur en ouvrira un, il apparaîtra ici, avec ses dates et ses règles."
                }
              />
            ) : (
              <>
                {/* Le calendrier (EXT-155) : en cours et à venir, par mois de début */}
                {byMonth(
                  competitions.filter((competition) => competition.status !== "FINISHED"),
                ).map((group) => (
                  <div key={group.month} className="flex flex-col gap-4">
                    <h2 className="text-sm font-medium text-text-muted first-letter:uppercase">
                      {group.month}
                    </h2>
                    {group.competitions.map(renderCard)}
                  </div>
                ))}
                {/* Ce que la simulation garantit, le même pour tous les concours : dit une fois */}
                <p className="text-xs text-text-muted">{SIMULATION_NOTE}</p>
                {pastOnes(competitions).length > 0 && (
                  <div className="flex flex-col gap-4">
                    <h2 className="text-sm font-medium text-text-muted">Concours passés</h2>
                    {pastOnes(competitions).map(renderCard)}
                  </div>
                )}
              </>
            )}
          </section>
          {/* Après les concours ouverts à tous : le premier regard va à la liste (EXT-250) */}
          {canJoin && <PrivateCompetitionPanel />}
        </div>
        {/* À côté de la liste : comment participer, puis comment se joue le classement ; sous la
            liste sur un écran plus étroit, pour que les concours restent en haut (EXT-239 § 6.1) */}
        <div className="flex flex-col gap-6">
          {guide}
          <ScoreExplanation />
          {explanation}
        </div>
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
