import { Megaphone } from "lucide-react";
import { type SyntheticEvent, useState } from "react";

import { formatDateTime } from "@/shared/i18n/format";
import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { TextAreaField } from "@/shared/ui/TextAreaField";

import { useCompetitionNotices } from "../hooks/useCompetitions";

const MAX_LENGTH = 500;

/**
 * Les annonces du formateur (EXT-156), la plus récente d'abord ; qui gère les concours en écrit une
 * sur un concours publié. Rien n'apparaît s'il n'y en a aucune et qu'on ne peut pas en écrire.
 */
export function CompetitionAnnouncements({
  competition,
  canManage,
}: {
  competition: CompetitionResponse;
  canManage: boolean;
}) {
  const notices = useCompetitionNotices();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [message, setMessage] = useState("");
  const canWrite = canManage && competition.isPublished && !competition.isArchived;
  if (competition.announcements.length === 0 && !canWrite) {
    return null;
  }
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    notices.announce(competition.id, message.trim(), () => {
      setMessage("");
    });
  };
  return (
    <Card title="Annonces" headingLevel={2}>
      <div className="flex flex-col gap-4">
        {competition.announcements.length === 0 ? (
          <p className="text-sm text-text-muted">Aucune annonce pour l&apos;instant.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {competition.announcements.map((announcement) => (
              <li key={`${announcement.createdAt}-${announcement.message}`} className="text-sm">
                <p className="text-text">{announcement.message}</p>
                <p className="text-xs text-text-muted">
                  {formatDateTime(announcement.createdAt, timezone)}
                </p>
              </li>
            ))}
          </ul>
        )}
        {canWrite && (
          <form onSubmit={submit} className="flex flex-col gap-2 border-t border-border pt-3">
            <TextAreaField
              label="Nouvelle annonce"
              value={message}
              maxLength={MAX_LENGTH}
              onChange={(event) => {
                setMessage(event.target.value);
              }}
            />
            {notices.problem !== null && (
              <Notice tone="error" title="Annonce refusée">
                {notices.problem}
              </Notice>
            )}
            <Button
              type="submit"
              className="self-start"
              disabled={notices.isAnnouncing || message.trim() === ""}
              icon={<Megaphone size={16} aria-hidden="true" />}
            >
              Publier l&apos;annonce
            </Button>
          </form>
        )}
      </div>
    </Card>
  );
}
