import { Menu, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { NavLink } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { classNames } from "@/shared/lib/class-names";

import { primaryDestinations, visibleNavigation } from "../navigation";

const ITEM_CLASSES =
  "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight";

/**
 * Navigation d'un téléphone (critique de design, décision du 04/11/2026) : la barre latérale
 * prenait 72 px sur 390. Les quatre écrans les plus utilisés sont sous le pouce, en bas ; « Plus »
 * ouvre toutes les rubriques permises à l'utilisateur.
 */
export function BottomNavigation() {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const { hasPermission } = useCurrentUser();
  const groups = visibleNavigation(hasPermission);
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-1 pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5">
        {primaryDestinations(groups).map(({ path, shortLabel, label, icon: Icon }) => (
          <li key={path}>
            <NavLink
              to={path}
              aria-label={label}
              className={({ isActive }) =>
                classNames(
                  ITEM_CLASSES,
                  isActive ? "font-medium text-accent-text" : "text-text-muted",
                )
              }
            >
              <Icon size={20} aria-hidden="true" />
              <span className="max-w-full truncate">{shortLabel ?? label}</span>
            </NavLink>
          </li>
        ))}
        <li>
          <Dialog.Root open={isMoreOpen} onOpenChange={setIsMoreOpen}>
            <Dialog.Trigger className={classNames(ITEM_CLASSES, "text-text-muted")}>
              <Menu size={20} aria-hidden="true" />
              Plus
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-x-0 bottom-0 z-50 flex max-h-[80vh] flex-col rounded-t-dialog border-t border-border bg-surface-1 pb-[env(safe-area-inset-bottom)] text-text"
              >
                <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
                  <Dialog.Title className="font-display text-lg">Toutes les rubriques</Dialog.Title>
                  <Dialog.Close
                    aria-label="Fermer les rubriques"
                    className="-mr-2 inline-flex size-10 items-center justify-center rounded-field text-text-muted"
                  >
                    <X size={18} aria-hidden="true" />
                  </Dialog.Close>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
                  {groups.map((group) => (
                    <section key={group.label} aria-label={group.label} className="py-2">
                      <h2 className="px-2 pb-1 text-sm font-medium text-text-muted">
                        {group.label}
                      </h2>
                      <ul>
                        {group.screens.map(({ path, label, icon: Icon }) => (
                          <li key={path}>
                            <NavLink
                              to={path}
                              onClick={() => {
                                setIsMoreOpen(false);
                              }}
                              className="flex min-h-11 items-center gap-3 rounded-field px-2 text-sm text-text aria-[current=page]:font-medium aria-[current=page]:text-accent-text"
                            >
                              <Icon size={18} aria-hidden="true" className="shrink-0" />
                              {label}
                            </NavLink>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </li>
      </ul>
    </nav>
  );
}
