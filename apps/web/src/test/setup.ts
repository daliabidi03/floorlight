import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { useSessionStore } from "@/shared/lib/session-store";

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

afterEach(() => {
  cleanup();
  localStorage.clear();
  // Chaque test commence sans session, comme un premier chargement de page
  useSessionStore.setState({ status: "checking", accessToken: null });
});
