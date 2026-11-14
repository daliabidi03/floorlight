import { ChevronDown } from "lucide-react";
import { useState } from "react";

import type { NotificationGroup } from "../utils/notification-groups";
import { NotificationItem } from "./NotificationItem";

interface NotificationGroupItemProps {
  group: NotificationGroup;
  onMarkRead: (notificationId: string) => void;
  onFollow?: () => void;
}

/**
 * Des notifications répétitives regroupées (EXT-101) : la plus récente, « et 2 autres », puis un
 * bouton qui déplie les autres, chacune avec son heure et son lien.
 */
export function NotificationGroupItem({ group, onMarkRead, onFollow }: NotificationGroupItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const count = group.others.length;
  return (
    <li className="flex flex-col">
      <NotificationItem
        notification={group.latest}
        onMarkRead={onMarkRead}
        repeats={count}
        {...(onFollow === undefined ? {} : { onFollow })}
      />
      {count > 0 && (
        <>
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => {
              setIsOpen((open) => !open);
            }}
            className="ml-12 inline-flex min-h-8 w-fit items-center gap-1 text-xs text-text-muted hover:text-text"
          >
            <ChevronDown
              aria-hidden="true"
              className={isOpen ? "size-3.5 rotate-180" : "size-3.5"}
            />
            {isOpen ? "Replier" : `Voir les ${String(count + 1)}`}
          </button>
          {isOpen && (
            <ul
              aria-label="Notifications semblables"
              className="ml-6 flex flex-col gap-1 border-l border-border pl-2"
            >
              {group.others.map((notification) => (
                <li key={notification.id}>
                  <NotificationItem
                    notification={notification}
                    onMarkRead={onMarkRead}
                    {...(onFollow === undefined ? {} : { onFollow })}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </li>
  );
}
