import { vi } from "vitest";

function mediaList(query: string, matches: boolean): MediaQueryList {
  return {
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as MediaQueryList;
}

/** Simule un téléphone : les requêtes « max-width » correspondent, jsdom n'a pas d'écran. */
export function simulatePhoneScreen(): void {
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    mediaList(query, query.includes("max-width")),
  );
}

/** L'écran large de `test/setup.ts`, à rétablir après un test sur téléphone. */
export function simulateWideScreen(): void {
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    mediaList(query, query.includes("min-width")),
  );
}
