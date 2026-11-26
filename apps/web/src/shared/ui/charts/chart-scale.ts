/** Pas « ronds » d'une graduation : 1, 2, 2,5 ou 5 fois une puissance de dix. */
const NICE_STEPS = [1, 2, 2.5, 5, 10];
const DEFAULT_TICK_COUNT = 4;
/** Une série plate : 1 % de marge de part et d'autre, pour qu'elle ne colle pas au bord. */
const FLAT_MARGIN = 0.01;

/**
 * Graduations d'un axe qui part de 0 (les barres partent toujours de 0, docs/02 §6) : des valeurs
 * rondes jusqu'au premier pas qui dépasse le maximum. 64 → 0, 20, 40, 60, 80.
 */
export function niceTicks(maximum: number, tickCount = DEFAULT_TICK_COUNT): number[] {
  if (maximum <= 0) {
    return [0, 1];
  }
  const step = niceStep(maximum / tickCount);
  const ticks = [0];
  while ((ticks.at(-1) ?? 0) < maximum) {
    ticks.push(Number((ticks.length * step).toPrecision(12)));
  }
  return ticks;
}

/**
 * Des graduations rondes de part et d'autre de zéro (rendements mensuels, ADR-104 D8) : un seul
 * pas, choisi sur la plus grande des deux étendues, pour que zéro tombe toujours sur une graduation.
 */
export function signedTicks(
  minimum: number,
  maximum: number,
  tickCount = DEFAULT_TICK_COUNT,
): number[] {
  const low = Math.min(0, minimum);
  const high = Math.max(0, maximum);
  if (high - low <= 0) {
    return [0, 1];
  }
  const step = niceStep((high - low) / tickCount);
  const ticks: number[] = [];
  for (let tick = Math.floor(low / step); tick * step < high + step; tick += 1) {
    ticks.push(Number((tick * step).toPrecision(12)));
    if (tick * step >= high) {
      break;
    }
  }
  return ticks;
}

/** Le premier pas rond (1, 2, 2,5 ou 5 fois une puissance de dix) au moins égal à `rawStep`. */
function niceStep(rawStep: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  return (NICE_STEPS.find((nice) => nice * magnitude >= rawStep) ?? 10) * magnitude;
}

/**
 * Chasse d'un caractère des étiquettes de l'axe (police à chasse fixe, 12 px depuis EXT-241 partie D,
 * aucun texte utile plus petit) : 0,6 em, arrondi au-dessus pour l'espace fine des milliers.
 */
const AXIS_CHARACTER_PX = 7.5;

/**
 * La place à gauche du tracé pour que la plus longue étiquette de l'axe tienne entière
 * (« 18 750,00 » du TUNINDEX, rognée avec une marge fixe de 64 px, critique du lot C), jamais moins
 * que `minimum`.
 */
export function axisLabelSpace(labels: string[], gap: number, minimum: number): number {
  const longest = Math.max(0, ...labels.map((label) => label.length));
  return Math.max(minimum, gap + longest * AXIS_CHARACTER_PX);
}

/** Une étiquette sur `every` : assez de place pour chacune (environ 44 px), aucune ne chevauche. */
export function labelEvery(count: number, plotWidth: number, labelWidth = 44): number {
  if (count === 0 || plotWidth <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil((count * labelWidth) / plotWidth));
}

/**
 * Graduations rondes qui encadrent une plage de valeurs, sans partir de 0 : une courbe de valeur
 * se lit par ses variations (docs/02 §6 : seules les barres partent de 0). De 9 881 à 12 059 :
 * 9 000, 10 000 … 13 000. Chaque graduation est un multiple entier du pas (aucune erreur
 * d'arrondi qui ferait de 0 un 0,000…01).
 */
export function niceRangeTicks(
  minimum: number,
  maximum: number,
  tickCount = DEFAULT_TICK_COUNT,
): number[] {
  const margin = minimum === maximum ? Math.max(Math.abs(maximum) * FLAT_MARGIN, 1) : 0;
  const step = niceStep((maximum - minimum + 2 * margin) / tickCount);
  const first = Math.floor((minimum - margin) / step);
  const last = Math.ceil((maximum + margin) / step);
  const ticks: number[] = [];
  for (let multiple = first; multiple <= last; multiple += 1) {
    ticks.push(Number((multiple * step).toPrecision(12)));
  }
  return ticks;
}

/** Une date sur `every`, sans répéter un libellé : deux repères d'un même mois n'en font qu'un. */
export function distinctAxisLabels(
  dates: string[],
  every: number,
  format: (day: string) => string,
): { index: number; label: string }[] {
  const labels: { index: number; label: string }[] = [];
  dates.forEach((day, index) => {
    const label = format(day);
    if (index % every === 0 && label !== labels.at(-1)?.label) {
      labels.push({ index, label });
    }
  });
  return labels;
}

/** Un libellé de date placé sous l'axe : sa position et son ancrage. */
export interface PlacedAxisLabel {
  index: number;
  label: string;
  x: number;
  anchor: "middle" | "end";
}

/**
 * Place les libellés de dates sous l'axe : centrés sur leur séance, sauf près du bord droit (à
 * moins d'une demi-largeur), où ils s'alignent sur lui pour ne pas sortir du graphique. Un libellé
 * ainsi aligné qui chevaucherait le précédent est retiré : deux dates ne se superposent jamais.
 */
export function placeAxisLabels(
  labels: { index: number; label: string }[],
  xOf: (index: number) => number,
  plotRight: number,
  labelWidth: number,
  lastIndex: number,
): PlacedAxisLabel[] {
  const placed = labels.map(({ index, label }): PlacedAxisLabel => {
    const x = xOf(index);
    const isNearEdge = index === lastIndex || x > plotRight - labelWidth / 2;
    return { index, label, x, anchor: isNearEdge ? "end" : "middle" };
  });
  return placed.filter((item, position) => {
    const previous = placed[position - 1];
    if (item.anchor === "middle" || previous === undefined) {
      return true;
    }
    return item.x - labelWidth >= previous.x + labelWidth / 2;
  });
}
