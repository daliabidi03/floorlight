import { Moon, Palette as PaletteIcon, Sun } from "lucide-react";
import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

function ToggleButton({
  isPressed,
  onClick,
  children,
}: {
  isPressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={isPressed}
      onClick={onClick}
      className={classNames(
        "inline-flex min-h-10 items-center gap-2 rounded-field border px-3 text-sm",
        isPressed
          ? "border-accent bg-surface-2 text-text"
          : "border-border text-text-muted hover:text-text",
      )}
    >
      {children}
    </button>
  );
}

/** Bascule du thème et de la palette, pour voir chaque élément dans les 4 variantes. */
export function ThemeSwitcher() {
  const { theme, palette, setTheme, setPalette } = usePreferencesStore();
  return (
    <div role="group" aria-label="Thème de la page" className="flex flex-wrap gap-2">
      <ToggleButton
        isPressed={theme === "dark"}
        onClick={() => {
          setTheme("dark");
        }}
      >
        <Moon size={16} aria-hidden="true" />
        Sombre
      </ToggleButton>
      <ToggleButton
        isPressed={theme === "light"}
        onClick={() => {
          setTheme("light");
        }}
      >
        <Sun size={16} aria-hidden="true" />
        Clair
      </ToggleButton>
      <ToggleButton
        isPressed={palette === "colorblind"}
        onClick={() => {
          setPalette(palette === "colorblind" ? "standard" : "colorblind");
        }}
      >
        <PaletteIcon size={16} aria-hidden="true" />
        Palette daltonien
      </ToggleButton>
    </div>
  );
}
