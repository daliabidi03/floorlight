import { Check } from "lucide-react";
import { Link } from "react-router";

import { navArtUrl } from "@/app/layout/nav-art";
import type { NotificationResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { Button } from "@/shared/ui/Button";

import { lineOf, lineText } from "../utils/notification-line";

const ONE_MINUTE_MS = 60_000;

interface NotificationItemProps {
  notification: NotificationResponse;
  onMarkRead: (notificationId: string) => void;
  /** Le panneau se ferme quand on suit un lien. */
  onFollow?: () => void;
  /** Le nombre de notifications semblables regroupées sous celle-ci (EXT-101). */
  repeats?: number;
}

/**
 * Une notification (EXT-53, EXT-101) : d'abord le minimum utile, dans l'ordre où on le lit, le
 * module avec son image, qui, ce qui s'est passé (l'objet et le chiffre clé), l'heure ; puis le
 * détail, en plus petit. Toute la ligne mène à l'écran exact. Non lue : un point et un fond marqués
 * (jamais la couleur seule : « non lue » est écrit pour les lecteurs d'écran).
 */
export function NotificationItem({
  notification,
  onMarkRead,
  onFollow,
  repeats = 0,
}: NotificationItemProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const now = useNow(ONE_MINUTE_MS);
  const line = lineOf(notification, now, timezone);
  const isUnread = notification.readAt === null;
  const what = (
    <span className="font-medium text-text">
      {line.what}
      {repeats > 0 && (
        <span className="ml-2 text-xs font-normal text-text-muted">
          et {String(repeats)} {repeats === 1 ? "autre" : "autres"}
        </span>
      )}
    </span>
  );
  return (
    <div
      className={classNames(
        "relative flex items-start gap-3 rounded-field px-3 py-3",
        isUnread ? "bg-surface-2" : "",
      )}
    >
      {line.art === undefined ? (
        <span aria-hidden="true" className="size-6 shrink-0" />
      ) : (
        <img
          src={navArtUrl(line.art)}
          alt=""
          aria-hidden="true"
          width={24}
          height={24}
          className="mt-0.5 size-6 shrink-0"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-text-muted">
          <span className="font-medium text-text">{line.module}</span>
          <span aria-hidden="true">·</span>
          <span>{line.who}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
            {line.when}
          </time>
          {isUnread && (
            <>
              <span
                aria-hidden="true"
                className="ml-1 size-1.5 self-center rounded-full bg-accent"
              />
              <span className="sr-only">non lue</span>
            </>
          )}
        </p>
        {notification.link === null ? (
          <p>{what}</p>
        ) : (
          <Link
            to={notification.link}
            aria-label={lineText(line)}
            // Toute la ligne est cliquable : le lien s'étend sous le reste (sauf le bouton « lue »)
            className="underline-offset-2 after:absolute after:inset-0 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => {
              if (isUnread) {
                onMarkRead(notification.id);
              }
              onFollow?.();
            }}
          >
            {what}
          </Link>
        )}
        <p className="line-clamp-2 text-sm text-text-muted">{notification.body}</p>
      </div>
      {isUnread && (
        <Button
          variant="ghost"
          size="sm"
          className="relative z-10"
          aria-label={`Marquer comme lue : ${line.what}`}
          icon={<Check size={16} aria-hidden="true" />}
          onClick={() => {
            onMarkRead(notification.id);
          }}
        />
      )}
    </div>
  );
}
