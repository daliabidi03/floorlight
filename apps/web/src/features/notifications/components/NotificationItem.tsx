import { Check } from "lucide-react";
import { Link } from "react-router";

import type { NotificationResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { formatDateTime, formatRelativeTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";

interface NotificationItemProps {
  notification: NotificationResponse;
  onMarkRead: (notificationId: string) => void;
  /** Le panneau se ferme quand on suit un lien. */
  onFollow?: () => void;
}

/**
 * Une notification (EXT-53) : son type, son titre, son texte, son heure ; non lue, un point et un
 * fond légèrement marqués (jamais la couleur seule : « non lue » est écrit pour les lecteurs d'écran).
 */
export function NotificationItem({ notification, onMarkRead, onFollow }: NotificationItemProps) {
  const isUnread = notification.readAt === null;
  const title = <span className="font-medium text-text">{notification.title}</span>;
  return (
    <li
      className={classNames(
        "flex items-start gap-3 rounded-field px-3 py-3",
        isUnread ? "bg-surface-2" : "",
      )}
    >
      <span
        aria-hidden="true"
        className={classNames(
          "mt-1.5 size-2 shrink-0 rounded-full",
          isUnread ? "bg-accent" : "bg-transparent",
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-text-muted">
          <span>{notification.typeLabel}</span>
          <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
            {formatRelativeTime(notification.createdAt)}
          </time>
          {isUnread && <span className="sr-only">non lue</span>}
        </p>
        {notification.link === null ? (
          title
        ) : (
          <Link
            to={notification.link}
            className="underline-offset-2 hover:underline"
            onClick={() => {
              if (isUnread) {
                onMarkRead(notification.id);
              }
              onFollow?.();
            }}
          >
            {title}
          </Link>
        )}
        <p className="line-clamp-3 text-sm text-text-muted">{notification.body}</p>
      </div>
      {isUnread && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Marquer comme lue : ${notification.title}`}
          icon={<Check size={16} aria-hidden="true" />}
          onClick={() => {
            onMarkRead(notification.id);
          }}
        />
      )}
    </li>
  );
}
