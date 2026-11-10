import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Link, NavLink } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";

import { visibleNavigation } from "../navigation";
import { BrandMark } from "./BrandMark";
import { Logotype } from "./Logotype";

/** Écrans larges (≥ 1024 px) : barre latérale complète si l'utilisateur ne l'a pas repliée. */
const WIDE_SCREEN_QUERY = "(min-width: 1024px)";

/**
 * Barre latérale groupée de docs/02 §5 ; 240 px, repliable à 72 px (icônes seules). Elle ne montre
 * que les écrans permis à l'utilisateur.
 */
export function Sidebar() {
  const isSidebarCollapsed = usePreferencesStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = usePreferencesStore((state) => state.toggleSidebar);
  const isWideScreen = useMediaQuery(WIDE_SCREEN_QUERY);
  const isCollapsed = isSidebarCollapsed || !isWideScreen;
  // Seuls les écrans permis sont proposés ; le serveur refuse de toute façon les autres (SEC-02)
  const { hasPermission } = useCurrentUser();
  const groups = visibleNavigation(hasPermission);

  return (
    // z-20 : le menu reste au-dessus du contenu qui défile à côté. Le bandeau des cotations rogne
    // ses liens à son bord gauche, mais leur boîte continue sous le menu : sans cela, un lien
    // presque sorti passait pour recouvrir les liens du menu (WCAG 2.5.8, ADR-013 D12)
    <nav
      aria-label="Navigation principale"
      className={classNames(
        "glass-bar sticky top-0 z-20 flex h-screen shrink-0 flex-col border-r border-border transition-[width] duration-200",
        isCollapsed ? "w-[var(--sidebar-width-collapsed)]" : "w-[var(--sidebar-width)]",
      )}
    >
      <Link
        to="/"
        aria-label="Floorlight, page d'accueil"
        className="flex h-14 items-center gap-3 border-b border-border px-5 text-text"
      >
        <BrandMark />
        {/* Le nom dessiné, comme dans l'en-tête public : jamais dans la police des titres */}
        {!isCollapsed && <Logotype height={19} />}
      </Link>

      <div className="flex-1 overflow-y-auto py-3">
        {groups.map((group) => (
          <div key={group.label} className="mb-3">
            <p
              className={classNames(
                "px-5 pb-1 text-sm font-medium text-text-muted",
                isCollapsed && "sr-only",
              )}
            >
              {group.label}
            </p>
            <ul>
              {group.screens.map(({ path, label, icon: Icon }) => (
                <li key={path}>
                  <NavLink
                    to={path}
                    title={isCollapsed ? label : undefined}
                    className={({ isActive }) =>
                      classNames(
                        "mx-2 flex min-h-10 items-center gap-3 rounded-field px-3 text-sm",
                        isActive
                          ? "bg-surface-2 font-medium text-text shadow-[inset_3px_0_0_var(--accent)]"
                          : "text-text-muted hover:bg-surface-2 hover:text-text",
                      )
                    }
                  >
                    <Icon size={18} aria-hidden="true" className="shrink-0" />
                    <span className={classNames(isCollapsed && "sr-only")}>{label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {isWideScreen && (
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}
          aria-expanded={!isCollapsed}
          className="flex min-h-11 items-center gap-3 border-t border-border px-5 text-sm text-text-muted hover:text-text"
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
