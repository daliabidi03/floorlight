import { useState } from "react";

import type { NotificationResponseType } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Pagination } from "@/shared/ui/Pagination";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useNotificationActions, useNotificationList } from "../hooks/useNotifications";
import { groupNotifications } from "../utils/notification-groups";
import { MarketRadarCard } from "./MarketRadarCard";
import { NotificationGroupItem } from "./NotificationGroupItem";
import { NotificationTypeFilter } from "./NotificationTypeFilter";

const PAGE_SIZE = 50;

/** Toutes les notifications (EXT-53) : filtres par type et « non lues », 50 par page. */
export function NotificationsPage() {
  const [type, setType] = useState<NotificationResponseType | null>(null);
  const [isUnreadOnly, setIsUnreadOnly] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const { markRead, markAllRead, isMarkingAll } = useNotificationActions();
  const { page, isLoading, isError, retry } = useNotificationList({
    ...(type === null ? {} : { type }),
    unreadOnly: isUnreadOnly,
    page: pageIndex,
    pageSize: PAGE_SIZE,
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Toutes les notifications"
        description="Réglez chaque type dans votre profil."
        actions={
          <Button
            variant="secondary"
            disabled={isMarkingAll || page === null || page.unreadCount === 0}
            onClick={markAllRead}
          >
            Marquer tout lu
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <Card>
          <div className="mb-4 flex flex-wrap items-end gap-4">
            <div className="w-full sm:w-64">
              <NotificationTypeFilter
                value={type}
                onChange={(next) => {
                  setType(next);
                  setPageIndex(0);
                }}
              />
            </div>
            <TogglePill
              label="Non lues seulement"
              count={page === null ? null : page.unreadCount}
              isPressed={isUnreadOnly}
              onChange={(next) => {
                setIsUnreadOnly(next);
                setPageIndex(0);
              }}
            />
          </div>
          {isLoading && <Skeleton className="h-40 w-full" />}
          {isError && (
            <ErrorState message="Vos notifications n'ont pas pu être chargées." onRetry={retry} />
          )}
          {page !== null && page.items.length === 0 && (
            <EmptyState
              title={
                isUnreadOnly || type !== null ? "Rien avec ces filtres" : "Aucune notification"
              }
              description={
                isUnreadOnly || type !== null
                  ? "Changez de type ou affichez aussi les notifications lues."
                  : "Un ordre exécuté, une alerte de prix ou une annonce apparaîtront ici."
              }
            />
          )}
          {page !== null && page.items.length > 0 && (
            <>
              <ul className="flex flex-col gap-1">
                {groupNotifications(page.items).map((group) => (
                  <NotificationGroupItem key={group.key} group={group} onMarkRead={markRead} />
                ))}
              </ul>
              <div className="mt-4">
                <Pagination
                  page={page.page}
                  pageCount={Math.max(1, Math.ceil(page.total / PAGE_SIZE))}
                  totalCount={page.total}
                  itemLabel="notifications"
                  onPageChange={setPageIndex}
                />
              </div>
            </>
          )}
        </Card>
        {/* Ce qui attend une lecture d'abord ; le Radar du marché ensuite (audit de design) */}
        <div className="min-w-0">
          <MarketRadarCard />
        </div>
      </div>
    </div>
  );
}
