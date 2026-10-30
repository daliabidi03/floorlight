/** Pas « ronds » d'une graduation : 1, 2, 2,5 ou 5 fois une puissance de dix. */
const NICE_STEPS = [1, 2, 2.5, 5, 10];
const DEFAULT_TICK_COUNT = 4;

/**
 * Graduations d'un axe qui part de 0 (les barres partent toujours de 0, docs/02 §6) : des valeurs
 * rondes jusqu'au premier pas qui dépasse le maximum. 64 → 0, 20, 40, 60, 80.
 */
export function niceTicks(maximum: number, tickCount = DEFAULT_TICK_COUNT): number[] {
  if (maximum <= 0) {
    return [0, 1];
  }
  const rawStep = maximum / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = (NICE_STEPS.find((nice) => nice * magnitude >= rawStep) ?? 10) * magnitude;
  const ticks = [0];
  while ((ticks.at(-1) ?? 0) < maximum) {
    ticks.push(Number((ticks.length * step).toPrecision(12)));
  }
  return ticks;
}

/** Une étiquette sur `every` : assez de place pour chacune (environ 44 px), aucune ne chevauche. */
export function labelEvery(count: number, plotWidth: number, labelWidth = 44): number {
  if (count === 0 || plotWidth <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil((count * labelWidth) / plotWidth));
}
