import { Megaphone, Pencil, UserPlus } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";

import {
  capitalText,
  competitionPath,
  myEntryText,
  participantsText,
  periodText,
} from "../utils/competition-text";
import { StatusPill } from "./StatusPill";

interface CompetitionCardProps {
  competition: CompetitionResponse;
  /** L'utilisateur peut concourir : il passe des ordres (ADR-026 D3). */
  canJoin: boolean;
  isJoining: boolean;
  onJoin: () => void;
  /** Gestion des concours (ADR-026 D4) : modifier tant que le concours n'a pas commencé. */
  onEdit: (() => void) | null;
  /** Publier un brouillon (EXT-156) ; null pour qui ne gère pas les concours. */
  onPublish?: (() => void) | null;
  isPublishing?: boolean;
}

/** Un concours dans la liste de l'Arène : dates, capital, inscrits, et ce que je peux y faire. */
export function CompetitionCard({
  competition,
  canJoin,
  isJoining,
  onJoin,
  onEdit,
  onPublish = null,
  isPublishing = false,
}: CompetitionCardProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const entry = myEntryText(competition);
  // Le serveur dit si les inscriptions sont ouvertes : son horloge fait foi (EXT-156)
  const canEnter = competition.isOpenForEntries;
  return (
    <Card
      title={competition.title}
      description={periodText(competition)}
      headingLevel={3}
      actions={
        <span className="flex items-center gap-2">
          {!competition.isPublished && (
            <span className="rounded-full border border-warning px-2 py-0.5 text-xs font-medium text-warning-text">
              Brouillon
            </span>
          )}
          <StatusPill competition={competition} />
        </span>
      }
    >
      <p className="text-sm">{competition.description}</p>
      <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="font-medium">Capital de départ</dt>
        <dd>
          <span className="font-numeric">{capitalText(competition)}</span> pour chacun
        </dd>
        <dt className="font-medium">Participants</dt>
        <dd>{participantsText(competition.participantCount)}</dd>
        {competition.status !== "FINISHED" && (
          <>
            <dt className="font-medium">Inscriptions</dt>
            <dd>jusqu&apos;au {formatDateTime(competition.entriesCloseAt, timezone)}</dd>
          </>
        )}
        {entry !== null && (
          <>
            <dt className="font-medium">Ma participation</dt>
            <dd>{entry}</dd>
          </>
        )}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink to={competitionPath(competition.id)} variant="secondary">
          {competition.status === "UPCOMING" ? "Voir les règles" : "Voir le classement"}{" "}
          <span className="sr-only">{competition.title}</span>
        </ButtonLink>
        {competition.myEntry === null && canJoin && canEnter && (
          <Button
            onClick={onJoin}
            disabled={isJoining}
            icon={<UserPlus size={16} aria-hidden="true" />}
          >
            {isJoining ? (
              "Inscription…"
            ) : (
              <>
                S'inscrire <span className="sr-only">à {competition.title}</span>
              </>
            )}
          </Button>
        )}
        {onPublish !== null && !competition.isPublished && !competition.isArchived && (
          <Button
            onClick={onPublish}
            disabled={isPublishing}
            icon={<Megaphone size={16} aria-hidden="true" />}
            aria-label={`Publier ${competition.title}`}
          >
            {isPublishing ? "Publication…" : "Publier"}
          </Button>
        )}
        {onEdit !== null && competition.isEditable && !competition.isArchived && (
          <Button
            variant="ghost"
            onClick={onEdit}
            icon={<Pencil size={16} aria-hidden="true" />}
            aria-label={`Modifier ${competition.title}`}
          >
            Modifier
          </Button>
        )}
      </div>
    </Card>
  );
}
