import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { visibleNavigation } from "../navigation";
import { BrandMark } from "./BrandMark";
import { currentEntryPath } from "./current-entry";
import { Logotype } from "./Logotype";
import { NavIcon } from "./NavIcon";
import { SidebarWatchlist } from "./SidebarWatchlist";

/** Écrans larges (≥ 1024 px) : barre latérale complète si l'utilisateur ne l'a pas repliée. */
const WIDE_SCREEN_QUERY = "(min-width: 1024px)";
/** La devise courte de Floorlight, sous le logo (la même que l'accueil). */
const MOTTO = "la lumière du trading floor";

/**
 * Barre latérale de l'application (EXT-89, ADR-065 D1) : le logo et la devise, la recherche en
 * pilule, les entrées sous des groupes titrés, l'entrée active dans une
 * fond élevé marqué d'un trait bleu (« Terminal institutionnel », ADR-096), et la liste de suivi aux vrais cours. Icônes Lucide au trait, toutes
 * de 18 px et de même épaisseur (EXT-133). Un seul bord intérieur pour
 * tout (24 px). Repliable à 76 px : les icônes seules, chaque libellé gardé pour le lecteur
 * d'écran. Seuls les écrans permis sont proposés ; le serveur refuse les autres (SEC-02).
 */
export function Sidebar() {
  const isSidebarCollapsed = usePreferencesStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = usePreferencesStore((state) => state.toggleSidebar);
  const isWideScreen = useMediaQuery(WIDE_SCREEN_QUERY);
  const isCollapsed = isSidebarCollapsed || !isWideScreen;
  const { hasPermission } = useCurrentUser();
  const groups = visibleNavigation(hasPermission);
  const entries = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  // Une seule entrée allumée : la plus précise (« Stress tests publiés », pas aussi « Stress testing »)
  const current = currentEntryPath(
    groups.flatMap((group) => group.screens.map((screen) => screen.path)),
    pathname,
  );
  // L'entrée de la page ouverte reste visible, même loin dans la liste (Risk Lab, administration)
  // Le défilement s'arrête au début de sa rubrique, jamais au milieu d'une ligne (EXT-243, jury)
  useEffect(() => {
    const menu = entries.current;
    const active = menu?.querySelector<HTMLElement>("[aria-current='page']");
    if (menu === null || active === null || active === undefined) {
      return;
    }
    const menuBox = menu.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    if (activeBox.top < menuBox.top || activeBox.bottom > menuBox.bottom) {
      const group = active.closest<HTMLElement>("[data-sidebar-group]") ?? active;
      menu.scrollTop += group.getBoundingClientRect().top - menuBox.top;
    }
    // En bas de la liste, le défilement s'arrête où il peut : la ligne coupée en haut est alors
    // ramenée à son début, pour qu'aucune demi-ligne ne reste visible
    const top = menu.getBoundingClientRect().top;
    for (const line of menu.querySelectorAll<HTMLElement>("h2, li")) {
      const box = line.getBoundingClientRect();
      if (box.bottom > top + 1) {
        if (box.top < top - 1) {
          menu.scrollTop += box.top - top;
        }
        break;
      }
    }
  }, [pathname]);

  return (
    // z-20 : le menu reste au-dessus du contenu qui défile à côté (WCAG 2.5.8, ADR-013 D12)
    <nav
      aria-label="Navigation principale"
      className={classNames(
        "sticky top-0 z-20 flex h-screen shrink-0 flex-col border-r border-border bg-surface-sidebar transition-[width] duration-200 motion-reduce:transition-none",
        isCollapsed ? "w-[var(--sidebar-width-collapsed)]" : "w-[var(--sidebar-width)]",
      )}
    >
      {/* Un filet sous la marque : la liste qui défile ne vient plus se coller au slogan, et un
          fondu en haut et en bas dit qu'elle continue (EXT-241, partie D) */}
      <Link
        to="/"
        className="flex min-h-16 flex-col justify-center border-b border-border px-6 pt-3 pb-3 text-text"
      >
        <span className="flex items-center gap-3">
          <BrandMark />
          {!isCollapsed && <Logotype height={19} />}
          <span className="sr-only">Floorlight, page d'accueil</span>
        </span>
        {!isCollapsed && (
          <span aria-hidden="true" className="mt-1 text-xs text-text-muted">
            {MOTTO}
          </span>
        )}
      </Link>

      <div
        ref={entries}
        data-sidebar-menu=""
        className="flex-1 overflow-y-auto px-3 pb-8 [mask-image:linear-gradient(to_bottom,transparent,black_1rem,black_calc(100%-1.5rem),transparent)]"
      >
        {groups.map((group, index) => (
          <div
            key={group.label}
            data-sidebar-group=""
            className={classNames(isCollapsed && index > 0 && "mt-3 border-t border-border pt-3")}
          >
            <h2 className={classNames("section-label px-3 pt-5 pb-1.5", isCollapsed && "sr-only")}>
              {group.label}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.screens.map(({ path, label }) => (
                <li key={path}>
                  <Link
                    to={path}
                    title={isCollapsed ? label : undefined}
                    aria-current={path === current ? "page" : undefined}
                    className={classNames(
                      // Ramenée dans la liste, l'entrée garde 1,5 rem au bord : jamais sous un fondu
                      "group relative flex min-h-10 scroll-my-6 items-center gap-3 rounded-field px-3 text-sm font-medium",
                      isCollapsed && "justify-center",
                      // L'entrée active : un fond élevé et un fin trait émeraude à gauche (ADR-110, A.1)
                      path === current
                        ? "bg-pill-active text-pill-active-text before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
                        : "text-text-muted hover:bg-surface-2 hover:text-text",
                    )}
                  >
                    <NavIcon path={path} />
                    <span className={classNames("min-w-0 flex-1", isCollapsed && "sr-only")}>
                      {label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {!isCollapsed && <SidebarWatchlist />}

      {isWideScreen && (
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}
          aria-expanded={!isCollapsed}
          className={classNames(
            "flex min-h-11 items-center gap-3 border-t border-border px-6 text-sm text-text-muted hover:text-text",
            isCollapsed && "justify-center px-0",
          )}
        >
          {isCollapsed ? (
            <PanelLeftOpen size={18} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={18} aria-hidden="true" />
          )}
          <span className={classNames(isCollapsed && "sr-only")}>Replier</span>
        </button>
      )}
    </nav>
  );
}
