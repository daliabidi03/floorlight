import { Menu, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { NavLink } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { classNames } from "@/shared/lib/class-names";

import { GlobalSearch } from "./GlobalSearch";

import { primaryDestinations, visibleNavigation } from "../navigation";
import { NavIcon } from "./NavIcon";

const ITEM_CLASSES =
  "flex h-13 min-w-11 flex-col items-center justify-center gap-0.5 rounded-field px-0.5 text-text-muted hover:bg-surface-2";
/** Le nom sous l'icône, à 12 px ; sous 375 px de large, les six noms ne tiendraient pas. */
const LABEL_CLASSES = "hidden text-xs leading-none whitespace-nowrap min-[375px]:block";
/** Un nom plus court que celui de l'écran, dont il reste un morceau (nom lu et nom vu s'accordent). */
const SHORT_LABELS: Record<string, string> = { "/dashboard": "Tableau" };

/**
 * Le dock d'un téléphone (EXT-89, ADR-065 D1) : une pilule flottante en bas de l'écran, sous le
 * pouce. Les quatre écrans les plus utilisés, icône et nom ; « Plus » ouvre toutes les rubriques
 * permises ; la recherche d'actif au bout. Chaque bouton est nommé pour le lecteur d'écran.
 */
export function BottomNavigation() {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const { hasPermission } = useCurrentUser();
  const groups = visibleNavigation(hasPermission);
  const canReadMarkets = hasPermission("market:read");
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 rounded-dialog border border-border bg-surface-1 px-1 py-1"
    >
      <ul className="flex items-center justify-between">
        {primaryDestinations(groups).map(({ path, label }) => (
          <li key={path}>
            <NavLink
              to={path}
              aria-label={label}
              title={label}
              className={({ isActive }) =>
                classNames(ITEM_CLASSES, isActive && "bg-pill-active hover:bg-pill-active")
              }
            >
              <NavIcon path={path} size={22} />
              <span className={LABEL_CLASSES}>{SHORT_LABELS[path] ?? label}</span>
            </NavLink>
          </li>
        ))}
        <li>
          <Dialog.Root open={isMoreOpen} onOpenChange={setIsMoreOpen}>
            <Dialog.Trigger aria-label="Plus de rubriques" title="Plus" className={ITEM_CLASSES}>
              <Menu size={22} aria-hidden="true" />
              <span className={LABEL_CLASSES}>Plus</span>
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
                        {group.screens.map(({ path, label }) => (
                          <li key={path}>
                            <NavLink
                              to={path}
                              onClick={() => {
                                setIsMoreOpen(false);
                              }}
                              className="flex min-h-11 items-center gap-3 rounded-field px-2 text-sm text-text aria-[current=page]:font-medium aria-[current=page]:text-accent-text"
                            >
                              <NavIcon path={path} />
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
        {canReadMarkets && (
          <li>
            <GlobalSearch variant="icon" />
          </li>
        )}
      </ul>
    </nav>
  );
}
