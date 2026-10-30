import type { CDPSession, Locator, Page } from "@playwright/test";

/** Ce que le navigateur a relevé pendant une animation (NFR-01, docs/02 §8 bis). */
export interface RenderingReport {
  /** Durées des tâches longues (plus de 50 ms) du fil principal, en millisecondes. */
  longTasks: number[];
  /** Somme des décalages de mise en page, interactions comprises (0 = aucun saut). */
  layoutShift: number;
  /** Les éléments qui ont bougé : balise, classes, début du texte, positions avant et après. */
  shiftedElements: string[];
}

interface LayoutShiftSource {
  node?: Node | null;
  previousRect: DOMRectReadOnly;
  currentRect: DOMRectReadOnly;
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
    const report: RenderingReport = { longTasks: [], layoutShift: 0, shiftedElements: [] };
    const box = (rect: DOMRectReadOnly) =>
      [rect.x, rect.y, rect.width, rect.height].map((value) => value.toFixed(1)).join(",");
    const describe = (source: LayoutShiftSource) => {
      const element = source.node instanceof Element ? source.node : source.node?.parentElement;
      const text = (source.node?.textContent ?? "").trim().slice(0, 30);
      const name = element === null || element === undefined ? "?" : element.tagName.toLowerCase();
      const classes = element?.getAttribute("class")?.slice(0, 60) ?? "";
      return `${name}.${classes} « ${text} » [${box(source.previousRect)}] → [${box(source.currentRect)}]`;
    };
    window.floorlightRendering = report;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        report.longTasks.push(Math.round(entry.duration));
      }
    }).observe({ type: "longtask" });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; sources?: LayoutShiftSource[] };
        report.layoutShift += shift.value;
        report.shiftedElements.push(...(shift.sources ?? []).map(describe));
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
  return page.evaluate(
    () => window.floorlightRendering ?? { longTasks: [], layoutShift: 0, shiftedElements: [] },
  );
}

/**
 * Valeurs d'une propriété calculée d'un bloc, relevées à chaque image pendant `ms`, à partir du
 * clic sur `trigger`. Le bloc est le parent du texte qui contient `label` (comme getByText), cherché à
 * chaque image : le clic peut le remplacer (« Rejouer » remonte les blocs). Le clic est donné dans
 * la page, au début du relevé : sur une machine chargée, l'aller-retour entre Playwright et le
 * navigateur, entre un clic et un relevé séparés, durait plus que l'animation, déjà finie au
 * premier relevé.
 */
export async function sampleStyleFromClick(
  trigger: Locator,
  label: string,
  property: "transform" | "opacity" | "animationName",
  ms: number,
): Promise<string[]> {
  return trigger.evaluate(
    (button, { label, property, ms }) =>
      new Promise<string[]>((resolve) => {
        const block = () =>
          [...document.body.querySelectorAll("*")].find(
            (element) =>
              element.childElementCount === 0 &&
              element.textContent.replace(/\s+/g, " ").includes(label),
          )?.parentElement;
        const samples: string[] = [];
        const end = performance.now() + ms;
        const sample = () => {
          const element = block();
          samples.push(
            element === undefined || element === null
              ? "absent"
              : getComputedStyle(element)[property],
          );
          if (performance.now() < end) {
            requestAnimationFrame(sample);
          } else {
            resolve(samples);
          }
        };
        (button as HTMLElement).click();
        requestAnimationFrame(sample);
      }),
    { label, property, ms },
  );
}

/** Une tâche du fil principal de la page : durée réelle et temps de processeur, en ms. */
export interface MainThreadTask {
  wallMs: number;
  cpuMs: number;
}

interface TraceEvent {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  dur?: number;
  tdur?: number;
  args?: { name?: string };
}

/** Durée au-delà de laquelle une tâche est « longue » (RAIL, Long Tasks API). */
export const LONG_TASK_MS = 50;
const MICROSECONDS_PER_MS = 1000;

/**
 * Trace Chromium du fil principal : chaque tâche avec sa durée réelle (`dur`) et son temps de
 * processeur (`tdur`). Sur une machine chargée, le système peut interrompre une tâche : sa durée
 * réelle s'allonge sans que la page travaille plus (relevé en CI : 52 ms réelles, 16 ms de
 * processeur). Le temps de processeur, lui, ne compte que le travail de la page (ADR-013 D11).
 */
export async function startMainThreadTrace(page: Page): Promise<CDPSession> {
  const session = await page.context().newCDPSession(page);
  await session.send("Tracing.start", {
    categories: "toplevel,disabled-by-default-devtools.timeline",
    transferMode: "ReturnAsStream",
  });
  return session;
}

/** Arrête la trace : les tâches dont la durée réelle ou le temps de processeur dépasse 50 ms. */
export async function stopMainThreadTrace(session: CDPSession): Promise<MainThreadTask[]> {
  const events = await stopTrace(session);
  await session.detach();
  const mainThreads = new Set(
    events
      .filter((event) => event.name === "thread_name" && event.args?.name === "CrRendererMain")
      .map((event) => `${String(event.pid)}:${String(event.tid)}`),
  );
  return events
    .filter(
      (event) =>
        event.name === "RunTask" &&
        event.ph === "X" &&
        mainThreads.has(`${String(event.pid)}:${String(event.tid)}`),
    )
    .map((event) => ({
      wallMs: Math.round((event.dur ?? 0) / MICROSECONDS_PER_MS),
      cpuMs: Math.round((event.tdur ?? 0) / MICROSECONDS_PER_MS),
    }))
    .filter((task) => task.wallMs > LONG_TASK_MS || task.cpuMs > LONG_TASK_MS);
}

/** Trace du fil principal pendant `ms`, sans rien faire d'autre. */
export async function traceMainThread(page: Page, ms: number): Promise<MainThreadTask[]> {
  const session = await startMainThreadTrace(page);
  await page.waitForTimeout(ms);
  return stopMainThreadTrace(session);
}

/** Les tâches longues de la page : plus de 50 ms de processeur sur son fil principal. */
export function pageLongTasks(tasks: MainThreadTask[]): MainThreadTask[] {
  return tasks.filter((task) => task.cpuMs > LONG_TASK_MS);
}

async function stopTrace(session: CDPSession): Promise<TraceEvent[]> {
  const complete = new Promise<string>((resolve) => {
    session.once("Tracing.tracingComplete", (event) => {
      resolve(event.stream ?? "");
    });
  });
  await session.send("Tracing.end");
  const stream = await complete;
  let text = "";
  for (;;) {
    const chunk = await session.send("IO.read", { handle: stream });
    text +=
      chunk.base64Encoded === true ? Buffer.from(chunk.data, "base64").toString() : chunk.data;
    if (chunk.eof) {
      break;
    }
  }
  await session.send("IO.close", { handle: stream });
  const parsed = JSON.parse(text) as { traceEvents: TraceEvent[] } | TraceEvent[];
  return Array.isArray(parsed) ? parsed : parsed.traceEvents;
}
