import { type Theme, usePreferencesStore } from "./preferences-store";
import { useMediaQuery } from "./use-media-query";

/** Thème affiché : celui choisi, sinon celui du système, suivi en direct. */
export function useEffectiveTheme(): Theme {
  const theme = usePreferencesStore((state) => state.theme);
  const isSystemDark = useMediaQuery("(prefers-color-scheme: dark)");
  return theme ?? (isSystemDark ? "dark" : "light");
}
