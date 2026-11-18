import { formatDate } from "@/shared/i18n/format";
import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";

/**
 * Le temps compressé (EXT-82) : la partie avance seule, une séance à la fois, à la vitesse choisie.
 * Elle se met en pause à chaque nouvelle phase, pour lire ce qui s'est passé et pourquoi.
 */
export const PLAY_SPEEDS = [
  { value: "slow", label: "Lente", secondsPerSession: 15 },
  { value: "normal", label: "Normale", secondsPerSession: 6 },
  { value: "fast", label: "Rapide", secondsPerSession: 2 },
  { value: "flash", label: "Éclair", secondsPerSession: 0.6 },
] as const;

export type PlaySpeed = (typeof PLAY_SPEEDS)[number]["value"];

export const DEFAULT_SPEED: PlaySpeed = "normal";

/** Le rythme de la durée choisie dans la Salle des jeux (EXT-153), en plus des quatre vitesses. */
export const CHOSEN_SPEED = "chosen";

export type ClockSpeed = PlaySpeed | typeof CHOSEN_SPEED;

/** Les secondes par séance d'une vitesse ; « chosen » : celles de la durée choisie. */
export function clockSeconds(speed: ClockSpeed, chosenSeconds: number | null): number {
  return speed === CHOSEN_SPEED ? (chosenSeconds ?? 0) : secondsPerSession(speed);
}

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const MS_PER_SECOND = 1000;
const MS_PER_DAY = 86_400_000;

export function secondsPerSession(speed: PlaySpeed): number {
  return PLAY_SPEEDS.find((item) => item.value === speed)?.secondsPerSession ?? 0;
}

export function tickMilliseconds(speed: PlaySpeed): number {
  return secondsPerSession(speed) * MS_PER_SECOND;
}

/** « 45 s », « 5 min 48 s », « 1 h 02 min ». */
export function durationText(totalSeconds: number): string {
  const seconds = Math.round(totalSeconds);
  if (seconds < SECONDS_PER_MINUTE) {
    return `${String(seconds)} s`;
  }
  if (seconds < SECONDS_PER_HOUR) {
    const rest = seconds % SECONDS_PER_MINUTE;
    const minutes = `${String(Math.floor(seconds / SECONDS_PER_MINUTE))} min`;
    return rest === 0 ? minutes : `${minutes} ${String(rest)} s`;
  }
  const minutes = Math.round((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  return `${String(Math.floor(seconds / SECONDS_PER_HOUR))} h ${String(minutes).padStart(2, "0")} min`;
}

/**
 * Ce que la vitesse compresse : « 83 jours de crise (du 29/08/2008 au 20/11/2008) joués en
 * 5 min 48 s » ; pour un scénario inventé, ses séances de bourse.
 */
export function compressionText(
  run: Pick<ScenarioRunResponse, "sessionCount" | "scenario">,
  speed: PlaySpeed,
): string {
  return compressionTextFor(run, secondsPerSession(speed));
}

/** Le même, pour un rythme donné en secondes par séance. */
export function compressionTextFor(
  run: Pick<ScenarioRunResponse, "sessionCount" | "scenario">,
  seconds: number,
): string {
  const played = durationText(run.sessionCount * seconds);
  const history = run.scenario.history ?? null;
  if (history === null) {
    return `${String(run.sessionCount)} séances de bourse jouées en ${played}`;
  }
  const days =
    (new Date(history.lastDay).getTime() - new Date(history.firstDay).getTime()) / MS_PER_DAY;
  return `${String(Math.round(days))} jours de crise (du ${formatDate(history.firstDay)} au ${formatDate(history.lastDay)}) joués en ${played}`;
}
