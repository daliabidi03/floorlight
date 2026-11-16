import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { InstrumentSearch } from "@/features/markets/components/InstrumentSearch";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { visibleNavigation } from "../navigation";
import { BrandMark } from "./BrandMark";
import { Logotype } from "./Logotype";
import { NAV_ART, navArtUrl } from "./nav-art";
import { SidebarWatchlist } from "./SidebarWatchlist";

/** Écrans larges (≥ 1024 px) : barre latérale complète si l'utilisateur ne l'a pas repliée. */
const WIDE_SCREEN_QUERY = "(min-width: 1024px)";
/** La devise courte de Floorlight, sous le logo (la même que l'accueil). */
const MOTTO = "la lumière du trading floor";

/** La petite image d'une entrée ; décorative, le libellé nomme l'entrée. */
function EntryArt({ path }: { path: string }) {
  const art = NAV_ART[path];
  if (art === undefined) {
    return <span aria-hidden="true" className="size-[22px] shrink-0" />;
  }
  return (
    <img
      src={navArtUrl(art)}
      alt=""
      aria-hidden="true"
      width={22}
      height={22}
      decoding="async"
      className="size-[22px] shrink-0 object-contain saturate-[.85] group-hover:saturate-100 group-aria-[current=page]:saturate-100"
    />
  );
}

/**
 * Barre latérale de l'application (EXT-89, ADR-065 D1) : le logo et la devise, la recherche en
 * pilule, les entrées en petites capitales sous des groupes titrés, l'entrée active dans une
 * pilule claire marquée d'or, et la liste de suivi aux vrais cours. Un seul bord intérieur pour
 * tout (24 px). Repliable à 76 px : les images seules, chaque libellé gardé pour le lecteur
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
  // L'entrée de la page ouverte reste visible, même loin dans la liste (Risk Lab, administration)
  useEffect(() => {
    entries.current
      ?.querySelector<HTMLElement>("[aria-current='page']")
      ?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  return (
    // z-20 : le menu reste au-dessus du contenu qui défile à côté (WCAG 2.5.8, ADR-013 D12)
    <nav
      aria-label="Navigation principale"
      className={classNames(
        "sticky top-0 z-20 flex h-screen shrink-0 flex-col border-r border-border bg-surface-1 transition-[width] duration-200 motion-reduce:transition-none",
        isCollapsed ? "w-[var(--sidebar-width-collapsed)]" : "w-[var(--sidebar-width)]",
      )}
    >
      <Link to="/" className="flex min-h-16 flex-col justify-center px-6 pt-3 text-text">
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

      {hasPermission("market:read") && (
        <div className={classNames("px-3 pt-3", isCollapsed && "flex justify-center")}>
          <InstrumentSearch variant={isCollapsed ? "icon" : "sidebar"} />
        </div>
      )}

      <div ref={entries} data-sidebar-menu="" className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group, index) => (
          <div
            key={group.label}
            className={classNames(isCollapsed && index > 0 && "mt-3 border-t border-border pt-3")}
          >
            <h2
              className={classNames(
                "px-3 pt-6 pb-2 font-sans text-xs text-text-muted",
                isCollapsed && "sr-only",
              )}
            >
              {group.label}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.screens.map(({ path, label }) => (
                <li key={path}>
                  <NavLink
                    to={path}
                    title={isCollapsed ? label : undefined}
                    className={({ isActive }) =>
                      classNames(
                        "group flex min-h-10 items-center gap-3 rounded-full px-3 text-[15px] font-medium tracking-[0.06em] [font-variant-caps:all-small-caps]",
                        isCollapsed && "justify-center",
                        isActive
                          ? "bg-pill-active text-pill-active-text"
                          : "text-text-muted hover:bg-surface-2 hover:text-text",
                      )
                    }
                  >
                    <EntryArt path={path} />
                    <span className={classNames("min-w-0 flex-1", isCollapsed && "sr-only")}>
                      {label}
                    </span>
                    {/* L'or marque l'entrée active, à côté de la pilule claire (critique) */}
                    <span
                      aria-hidden="true"
                      className={classNames(
                        "size-1.5 shrink-0 rounded-full bg-accent opacity-0 group-aria-[current=page]:opacity-100",
                        isCollapsed && "hidden",
                      )}
                    />
                  </NavLink>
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
