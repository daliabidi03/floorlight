import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";

/** Ce qu'une phase a fait à un actif, depuis son début jusqu'à la dernière séance jouée. */
export interface PhaseEffect {
  asset: string;
  name: string;
  /** Rendement simple sur la phase (0,05 = +5 %). */
  change: number;
}

/** Une phase révélée : ce qui s'est passé, pourquoi, et l'effet sur chaque actif (EXT-82). */
export interface PhaseStory {
  firstSession: number;
  /** Dernière séance jouée de la phase. */
  lastSession: number;
  isCurrent: boolean;
  title: string;
  headline: string;
  why: string;
  liquidityFactor: number;
  effects: PhaseEffect[];
}

function closesAt(run: ScenarioRunResponse, session: number): Record<string, string> | null {
  return run.sessions.find((item) => item.session === session)?.closes ?? null;
}

/** Les phases révélées, la plus récente d'abord ; l'effet se lit sur les clôtures de l'API. */
export function phaseStories(run: ScenarioRunResponse): PhaseStory[] {
  const stories = run.phases.map((phase, index) => {
    const next = run.phases[index + 1];
    const lastSession = next === undefined ? run.step : next.firstSession - 1;
    const start = closesAt(run, phase.firstSession - 1);
    const end = closesAt(run, Math.max(lastSession, phase.firstSession - 1));
    const effects =
      start === null || end === null || lastSession < phase.firstSession
        ? []
        : run.scenario.assets.map((asset) => ({
            asset: asset.code,
            name: asset.name,
            change: Number(end[asset.code]) / Number(start[asset.code]) - 1,
          }));
    return {
      firstSession: phase.firstSession,
      lastSession,
      isCurrent: next === undefined && run.status !== "FINISHED",
      title: phase.title,
      headline: phase.headline,
      why: phase.why,
      liquidityFactor: phase.liquidityFactor,
      effects,
    };
  });
  return stories.reverse();
}
