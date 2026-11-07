import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { afterEach, vi } from "vitest";

import { useQuoteStore } from "@/features/markets/api/quote-store";
import { useSessionStore } from "@/shared/lib/session-store";

import { resetFakeCharts } from "./fake-chart";
import { resetFakeRealtime } from "./fake-realtime";

// Le WebSocket STOMP est remplacé par un faux bus de messages (voir fake-realtime.ts)
vi.mock("@/shared/lib/realtime/realtime-client", () => import("./fake-realtime"));

// jsdom ne dessine pas sur un canvas : le graphique est remplacé par un faux qui enregistre
// les appels (voir fake-chart.ts). Le reste de la bibliothèque (types de séries, énumérations)
// est le vrai.
vi.mock("lightweight-charts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("lightweight-charts")>()),
  createChart: (await import("./fake-chart")).createChart,
  createSeriesMarkers: (await import("./fake-chart")).createSeriesMarkers,
}));

// Les animations sont jouées instantanément : un test lit l'état final, jamais une image du milieu.
// Les tests des composants de mouvement les réactivent eux-mêmes (shared/ui/motion).
MotionGlobalConfig.skipAnimations = true;

// jsdom ne fait pas défiler : les barres d'onglets y ramènent l'onglet ouvert (StickyTabs).
Element.prototype.scrollIntoView = vi.fn();

// jsdom ne fournit pas matchMedia : on simule un écran large (barre latérale dépliée).
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: query.includes("min-width"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })),
});

// jsdom ne fournit pas ResizeObserver, que les fenêtres flottantes de Radix (Popover) utilisent pour
// se placer. Les tests ne mesurent rien : un observateur qui n'observe rien suffit.
class NoResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
Object.defineProperty(window, "ResizeObserver", { writable: true, value: NoResizeObserver });

// jsdom ne fournit pas IntersectionObserver, qui dit à Motion et à la page d'accueil ce qui est à
// l'écran. Chaque élément observé y est annoncé entièrement visible : la page est lue comme si on
// la faisait défiler jusqu'au bout.
class VisibleIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "0px";
  readonly scrollMargin = "0px";
  readonly thresholds = [0];
  readonly #callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.#callback = callback;
  }

  observe(target: Element) {
    const bounds = target.getBoundingClientRect();
    queueMicrotask(() => {
      this.#callback(
        [
          {
            target,
            isIntersecting: true,
            intersectionRatio: 1,
            boundingClientRect: bounds,
            intersectionRect: bounds,
            rootBounds: null,
            time: performance.now(),
          },
        ],
        this,
      );
    });
  }

  unobserve() {
    // Rien à oublier : aucun élément n'est suivi dans le temps
  }

  disconnect() {
    // Idem : les annonces sont faites une fois, à l'observation
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
Object.defineProperty(window, "IntersectionObserver", {
  writable: true,
  value: VisibleIntersectionObserver,
});

// jsdom ne fournit pas document.fonts (chargement des polices) : chaque police y est déjà là.
// Les tests qui suivent l'arrivée d'une police remplacent load eux-mêmes (Formula.test.tsx).
Object.defineProperty(document, "fonts", {
  configurable: true,
  value: { load: vi.fn(() => Promise.resolve([])) },
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  // Chaque test commence sans session ni cotation, comme un premier chargement de page
  useSessionStore.setState({ status: "checking", accessToken: null });
  useQuoteStore.setState({ quotes: {} });
  resetFakeRealtime();
  resetFakeCharts();
});
