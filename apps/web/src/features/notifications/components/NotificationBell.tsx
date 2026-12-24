import { Bell } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { Link } from "react-router";

import type { NotificationResponseType } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import {
  useNotificationActions,
  useNotificationList,
  useNotificationStream,
  useUnreadCount,
} from "../hooks/useNotifications";
import { badgeOf, bellLabelOf } from "../utils/notification-types";
import { groupNotifications } from "../utils/notification-groups";
import { NotificationGroupItem } from "./NotificationGroupItem";
import { NotificationTypeFilter } from "./NotificationTypeFilter";

const PANEL_SIZE = 20;

/**
 * La cloche de la barre du haut (EXT-53) : le nombre de non lues, et le panneau des 20 dernières
 * (filtre par type, « Marquer comme lu », « Marquer tout lu », lien vers l'écran concerné).
 */
export function NotificationBell() {
  useNotificationStream();
  const unreadCount = useUnreadCount() ?? 0;
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState<NotificationResponseType | null>(null);
  const { markRead, markAllRead, isMarkingAll } = useNotificationActions();
  const { page, isLoading, isError, retry } = useNotificationList(
    { ...(type === null ? {} : { type }), pageSize: PANEL_SIZE },
    isOpen,
  );
  return (
    <Popover.Root modal open={isOpen} onOpenChange={setIsOpen}>
      {/* Le nom vient d'un texte lu par les lecteurs d'écran, pas d'un aria-label : la pastille
          « 9+ » serait sinon un texte visible absent du nom (WCAG 2.5.3, axe) */}
      <Popover.Trigger className="relative inline-flex size-(--control-sm) items-center sm:size-(--control-md) justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text">
        <span className="sr-only">{bellLabelOf(unreadCount)}</span>
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-loss-text px-1 font-mono text-[0.625rem] leading-4 font-semibold text-bg ring-2 ring-bg"
          >
            {badgeOf(unreadCount)}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          aria-label="Notifications"
          className="z-50 flex max-h-[min(36rem,80vh)] w-[min(24rem,calc(100vw-1rem))] flex-col rounded-card border border-border bg-surface-1 text-text"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-base font-medium">Notifications</h2>
            <Button
              variant="ghost"
              size="sm"
              disabled={unreadCount === 0 || isMarkingAll}
              onClick={markAllRead}
            >
              Marquer tout lu
            </Button>
          </header>
          <div className="border-b border-border px-4 py-2">
            <NotificationTypeFilter value={type} onChange={setType} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {isLoading && <Skeleton className="h-24 w-full" />}
            {isError && (
              <ErrorState message="Vos notifications n'ont pas pu être chargées." onRetry={retry} />
            )}
            {page !== null && page.items.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-text-muted">
                {type === null
                  ? "Aucune notification pour le moment."
                  : "Aucune notification de ce type."}
              </p>
            )}
            {page !== null && page.items.length > 0 && (
              <ul className="flex flex-col gap-1">
                {groupNotifications(page.items).map((group) => (
                  <NotificationGroupItem
                    key={group.key}
                    group={group}
                    onMarkRead={markRead}
                    onFollow={() => {
                      setIsOpen(false);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
          <footer className="border-t border-border px-4 py-3 text-sm">
            <Link
              to="/notifications"
              className="underline underline-offset-2 hover:text-text"
              onClick={() => {
                setIsOpen(false);
              }}
            >
              Toutes les notifications
            </Link>
          </footer>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
