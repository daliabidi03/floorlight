import { Pencil } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { BackLink } from "@/shared/ui/BackLink";
import { formatPoints } from "@/shared/i18n/format";
import type { LeaderboardResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useArenaGuide } from "../hooks/useArenaGuide";
import {
  useCompetitionChanges,
  useJoinCompetitionAction,
  useLeaderboard,
} from "../hooks/useCompetitions";
import {
  asOfText,
  capitalText,
  participantsText,
  periodText,
  rankText,
} from "../utils/competition-text";
import { ArchiveCompetitionModal } from "./ArchiveCompetitionModal";
import { CompetitionEditorModal } from "./CompetitionEditorModal";
import { LeaderboardTable } from "./LeaderboardTable";
import { competitionStep } from "../utils/arena-steps";
import { ArenaTabGuide } from "./ArenaTabGuide";
import { CompetitionAnnouncements } from "./CompetitionAnnouncements";
import { MyEntryCard } from "./MyEntryCard";

/** Ce que la plateforme garantit dans chaque concours (EXT-156, ADR-093). */
const COMPETITION_SAFEGUARDS = [
  "Un portefeuille dédié par participant, sans remise à zéro.",
  "Ordres acceptés seulement entre le début et la fin du concours.",
  "Au plus 50 ordres par jour sur le portefeuille du concours.",
  "Inscriptions closes dans le dernier cinquième du concours.",
  "Cours de la plateforme : réels différés quand une source existe, sinon simulés, toujours signalés.",
];
import { ScoreExplanation } from "./ScoreExplanation";
import { StatusPill } from "./StatusPill";
import { PagePurpose } from "@/shared/ui/PagePurpose";

/** Qui mène, et où j'en suis : la phrase à retenir du classement. */
function takeaway(leaderboard: LeaderboardResponse): string | null {
  const [leader] = leaderboard.standings;
  if (leader === undefined) {
    return null;
  }
  const mine = leaderboard.standings.find((standing) => standing.isMe);
  const lead = `${leaderboard.isFinal ? "Vainqueur" : "En tête"} : ${leader.displayName}, score ${formatPoints(leader.score)}.`;
  if (mine === undefined || mine === leader) {
    return mine === leader ? `${lead} C'est vous.` : lead;
  }
  // Mon rang d'abord : c'est ce que le joueur cherche (EXT-87) ; le meneur suit, derrière ⓘ
  return `Vous êtes ${rankText(mine.rank)} sur ${String(leaderboard.standings.length)}, score ${formatPoints(mine.score)}. ${lead}`;
}

type Dialog = "edit" | "archive" | null;

/**
 * Un concours (FOR-06, ADR-026) : ses règles et ses dates, ma participation, et le classement
 * ajusté au risque, en direct pendant le concours puis figé à la fin.
 */
export function CompetitionPage() {
  const { competitionId = "" } = useParams();
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("competition:manage");
  const { leaderboard, error, retry } = useLeaderboard(competitionId);
  // Lu en même temps que le classement et montré avec lui : le « vous êtes ici » n'arrive plus
  // après coup en poussant la page vers le bas (analyse du 14/11/2026). En panne, il manque, seul.
  const arenaGuide = useArenaGuide();
  const isGuidePending = arenaGuide.guide === null && arenaGuide.problem === null;
  const join = useJoinCompetitionAction();
  const [dialog, setDialog] = useState<Dialog>(null);
  const changes = useCompetitionChanges(() => {
    setDialog(null);
  });
  const openDialog = (next: Dialog) => {
    changes.reset();
    setDialog(next);
  };
  const problem = error === null ? null : toProblem(error);
  const competition = leaderboard?.competition ?? null;
  const summary = leaderboard === null ? null : takeaway(leaderboard);
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/arena" label="Arène" />
      {problem?.status === 404 && (
        <EmptyState
          title="Concours introuvable"
          description="Il n'existe pas, ou il a été archivé. Choisissez-en un dans l'Arène."
        />
      )}
      {problem !== null && problem.status !== 404 && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {problem === null && (leaderboard === null || isGuidePending) && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {leaderboard !== null && competition !== null && !isGuidePending && (
        <>
          <header data-page-header="" className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <StatusPill competition={competition} />
              <h1 data-entity-title="" className="text-2xl hyphens-auto">
                {competition.title}
              </h1>
              <PagePurpose />
              <p className="text-sm text-text-muted">
                {periodText(competition)} · {capitalText(competition)} pour chacun ·{" "}
                {participantsText(competition.participantCount)}
              </p>
            </div>
            {canManage && !competition.isArchived && (
              <div className="flex flex-wrap gap-3">
                {competition.isEditable && (
                  <Button
                    variant="secondary"
                    icon={<Pencil size={16} aria-hidden="true" />}
                    onClick={() => {
                      openDialog("edit");
                    }}
                  >
                    Modifier
                  </Button>
                )}
                <ArchiveCompetitionModal
                  competition={competition}
                  open={dialog === "archive"}
                  onOpenChange={(isOpen) => {
                    openDialog(isOpen ? "archive" : null);
                  }}
                  onArchive={() => {
                    changes.archive(competition.id);
                  }}
                  isPending={changes.isSaving}
                  problem={changes.problem}
                />
              </div>
            )}
          </header>
          <ArenaTabGuide
            guide={arenaGuide.guide}
            code="concours"
            currentIndex={competitionStep(competition)}
          />
          {join.problem !== null && (
            <Notice tone="warning" title="Inscription impossible">
              {join.problem}
            </Notice>
          )}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <MyEntryCard
              competition={competition}
              canJoin={hasPermission("order:place")}
              isJoining={join.joiningId === competition.id}
              onJoin={() => {
                join.join(competition.id);
              }}
            />
            <Card title="Règles" headingLevel={2}>
              <p className="text-sm whitespace-pre-line">{competition.description}</p>
              <p className="mt-3 text-sm whitespace-pre-line">{competition.rules}</p>
              {/* Les garde-fous de la plateforme (EXT-156), les mêmes pour tous les concours */}
              <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
                {COMPETITION_SAFEGUARDS.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </Card>
          </div>
          <CompetitionAnnouncements
            competition={competition}
            canManage={hasPermission("competition:manage")}
          />
          {/* Toute la largeur : les six colonnes du classement se lisent sans défiler */}
          <Card
            title={leaderboard.isFinal ? "Classement final" : "Classement en direct"}
            description={asOfText(leaderboard)}
            headingLevel={2}
          >
            <LeaderboardTable
              standings={leaderboard.standings}
              currency={competition.referenceCurrency}
            />
            {summary !== null && <TakeawayLine>{summary}</TakeawayLine>}
          </Card>
          <ScoreExplanation />
          {dialog === "edit" && (
            <CompetitionEditorModal
              competition={competition}
              onOpenChange={(isOpen) => {
                if (!isOpen) {
                  setDialog(null);
                }
              }}
              onSave={(request) => {
                changes.save(request, competition.id);
              }}
              isSaving={changes.isSaving}
              problem={changes.problem}
            />
          )}
        </>
      )}
    </div>
  );
}
