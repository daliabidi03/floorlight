import type { Locator, Page } from "@playwright/test";

/** Ce que le navigateur a relevé pendant une animation (NFR-01, docs/02 §8 bis). */
export interface RenderingReport {
  /** Durées des tâches longues (plus de 50 ms) du fil principal, en millisecondes. */
  longTasks: number[];
  /** Somme des décalages de mise en page, interactions comprises (0 = aucun saut). */
  layoutShift: number;
}

declare global {
  interface Window {
    floorlightRendering?: RenderingReport;
    floorlightLoadShift?: number;
  }
}

/** Commence à relever les tâches longues et les décalages de mise en page de la page ouverte. */
export async function startRenderingWatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const report: RenderingReport = { longTasks: [], layoutShift: 0 };
    window.floorlightRendering = report;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        report.longTasks.push(Math.round(entry.duration));
      }
    }).observe({ type: "longtask" });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        report.layoutShift += (entry as PerformanceEntry & { value: number }).value;
      }
    }).observe({ type: "layout-shift" });
  });
}

/**
 * Relève, à chaque page ouverte et dès son premier rendu, les décalages de mise en page qui ne
 * suivent pas un geste de l'utilisateur (définition du CLS, Core Web Vitals) : polices, données qui
 * arrivent, images. À appeler avant `page.goto`.
 */
export async function watchLoadShifts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.floorlightLoadShift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) {
          window.floorlightLoadShift = (window.floorlightLoadShift ?? 0) + shift.value;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

/** La somme des décalages relevés depuis le premier rendu de la page (`watchLoadShifts`). */
export async function loadShift(page: Page): Promise<number> {
  return page.evaluate(() => window.floorlightLoadShift ?? 0);
}

/** Le relevé depuis `startRenderingWatch`, une fois les animations finies. */
export async function renderingReport(page: Page): Promise<RenderingReport> {
  return page.evaluate(() => window.floorlightRendering ?? { longTasks: [], layoutShift: 0 });
}

/** Les valeurs successives d'une propriété calculée d'un élément, image par image, pendant `ms`. */
export async function sampleStyle(
  element: Locator,
  property: "transform" | "opacity" | "animationName",
  ms: number,
): Promise<string[]> {
  return element.evaluate(
    (node, { property, ms }) =>
      new Promise<string[]>((resolve) => {
        const samples: string[] = [];
        const end = performance.now() + ms;
        const sample = () => {
          samples.push(getComputedStyle(node)[property]);
          if (performance.now() < end) {
            requestAnimationFrame(sample);
          } else {
            resolve(samples);
          }
        };
        requestAnimationFrame(sample);
      }),
    { property, ms },
  );
}
