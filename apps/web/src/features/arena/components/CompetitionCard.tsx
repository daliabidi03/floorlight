import {
  ArrowLeftRight,
  CalendarClock,
  CircleCheck,
  Megaphone,
  Pencil,
  UserPlus,
} from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import {
  capitalText,
  competitionPath,
  durationText,
  myEntryText,
  participantsText,
  periodText,
} from "../utils/competition-text";
import { JoinCode } from "./JoinCode";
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
  /** Ce concours porte le seul bouton plein de la liste (trader ou s'inscrire). */
  isPrimary?: boolean;
  /** Le bandeau « Mon concours en cours » porte déjà le bouton « Trader dans ce concours ». */
  isInStandingBand?: boolean;
}

/**
 * Un concours dans la liste de l'Arène (EXT-239 § 6.4) : en tête, son nom, son statut, ma
 * participation et sa période ; l'état des inscriptions ; dans le corps, la description, le
 * capital, les inscrits, la durée et ce que la simulation garantit ; puis les actions que son
 * statut réel et mes droits permettent.
 */
export function CompetitionCard({
  competition,
  canJoin,
  isJoining,
  onJoin,
  onEdit,
  onPublish = null,
  isPublishing = false,
  isPrimary = false,
  isInStandingBand = false,
}: CompetitionCardProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const entry = myEntryText(competition);
  // Le serveur dit si les inscriptions sont ouvertes : son horloge fait foi (EXT-156)
  const canEnter = competition.isOpenForEntries;
  const titleId = `concours-${competition.id}`;
  return (
    <section
      aria-labelledby={titleId}
      className={
        competition.myEntry === null
          ? "flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-5"
          : "flex flex-col gap-4 rounded-card border border-accent/60 bg-surface-1 p-5"
      }
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 id={titleId} className="text-lg font-semibold text-text">
            {competition.title}
          </h3>
          <span className="flex flex-wrap items-center gap-2">
            {!competition.isPublished && (
              <span className="rounded-full border border-warning px-2 py-0.5 text-xs font-medium text-warning-text">
                Brouillon
              </span>
            )}
            {competition.isPrivate && (
              <span className="rounded-full border border-border px-2 py-0.5 text-xs text-text-muted">
                Privé
              </span>
            )}
            {competition.myEntry !== null && (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent/60 px-2 py-0.5 text-xs text-accent-text">
                <CircleCheck size={14} aria-hidden="true" />
                Inscrit
              </span>
            )}
            <StatusPill competition={competition} />
          </span>
        </div>
        <p className="text-sm text-text-muted">{periodText(competition)}</p>
        {competition.status !== "FINISHED" && (
          <p className="inline-flex items-center gap-1.5 text-sm text-text">
            <CalendarClock size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
            {canEnter
              ? `Inscriptions ouvertes jusqu'au ${formatDateTime(competition.entriesCloseAt, timezone)}`
              : `Inscriptions closes (limite : ${formatDateTime(competition.entriesCloseAt, timezone)})`}
          </p>
        )}
      </header>
      <p className="text-sm text-text">{competition.description}</p>
      {competition.isPrivate && competition.joinCode !== null && canEnter && (
        <JoinCode code={competition.joinCode} />
      )}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-text-muted">Capital de départ</dt>
          <dd>
            <span className="font-numeric">{capitalText(competition)}</span> virtuels, pour chacun
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-text-muted">Participants</dt>
          <dd>{participantsText(competition.participantCount)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-text-muted">Durée</dt>
          <dd>{durationText(competition)}</dd>
        </div>
        {entry !== null && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-text-muted">Ma participation</dt>
            <dd>{entry}</dd>
          </div>
        )}
      </dl>
      <div className="flex flex-wrap gap-3">
        <ButtonLink to={competitionPath(competition.id)} variant="secondary">
          {competition.status === "UPCOMING" ? "Voir les règles" : "Voir le classement"}{" "}
          <span className="sr-only">{competition.title}</span>
        </ButtonLink>
        {/* Inscrit, pendant le concours : trader son portefeuille dédié (étape « Trader ») */}
        {competition.myEntry !== null && competition.status === "RUNNING" && !isInStandingBand && (
          <ButtonLink
            to={`/trade?portfolioId=${competition.myEntry.portfolioId}`}
            variant={isPrimary ? "primary" : "secondary"}
            icon={<ArrowLeftRight size={16} aria-hidden="true" />}
          >
            Trader dans ce concours <span className="sr-only">: {competition.title}</span>
          </ButtonLink>
        )}
        {competition.myEntry === null && canJoin && canEnter && (
          <Button
            variant={isPrimary ? "primary" : "secondary"}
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
    </section>
  );
}
