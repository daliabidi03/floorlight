import { Moon, Sun } from "lucide-react";

import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useEffectiveTheme } from "@/shared/lib/use-effective-theme";

/**
 * Bascule du thème, sombre ou clair, en un clic (NFR-04). Le libellé dit ce que fait le bouton ;
 * l'icône montre le thème vers lequel on passe. Le choix est mémorisé (navigateur et profil) ;
 * sans choix, c'est le thème du système qui s'applique.
 */
export function ThemeToggle({ hasLabel = false }: { hasLabel?: boolean }) {
  const theme = useEffectiveTheme();
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const isDark = theme === "dark";
  const label = isDark ? "Passer au thème clair" : "Passer au thème sombre";
  const icon = isDark ? (
    <Sun size={16} aria-hidden="true" />
  ) : (
    <Moon size={16} aria-hidden="true" />
  );
  if (hasLabel) {
    // Variante du menu du compte, sur un téléphone : l'icône et le libellé
    return (
      <button
        type="button"
        onClick={() => {
          setTheme(isDark ? "light" : "dark");
        }}
        className="inline-flex min-h-10 w-full items-center gap-2 rounded-field px-2 text-sm hover:bg-surface-2"
      >
        {icon}
        {label}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        setTheme(isDark ? "light" : "dark");
      }}
      className="inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text"
    >
      {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
