import type { NotificationResponse } from "@/shared/lib/api/generated/core-api";

/** Des notifications répétitives qui se suivent : la plus récente d'abord, puis les autres. */
export interface NotificationGroup {
  key: string;
  latest: NotificationResponse;
  others: NotificationResponse[];
}

/**
 * Regroupe les notifications répétitives (EXT-101) : à la suite dans la liste (la plus récente
 * d'abord) et de même clé, par exemple trois alertes de prix sur KO. Une notification d'une autre
 * clé, entre deux, coupe le groupe : l'ordre du temps reste lisible.
 */
export function groupNotifications(items: NotificationResponse[]): NotificationGroup[] {
  const groups: NotificationGroup[] = [];
  for (const item of items) {
    const current = groups.at(-1);
    if (current !== undefined && current.latest.groupKey === item.groupKey) {
      current.others.push(item);
    } else {
      groups.push({ key: item.id, latest: item, others: [] });
    }
  }
  return groups;
}
