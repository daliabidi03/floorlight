/** Couleurs du graphique, lues dans les tokens CSS : elles suivent le thème. */
export interface ChartColors {
  background: string;
  text: string;
  grid: string;
  gain: string;
  loss: string;
  line: string;
  /** Repère posé sur une bougie (séance inhabituelle) : ni gain ni perte, une alerte */
  marker: string;
  /** Repère neutre (décision de l'agent, EXT-233) : ni gain, ni perte, ni alerte */
  neutralMarker: string;
  font: string;
  /** Palette des séries (Okabe-Ito, lisible par les daltoniens, docs/02 §3) : 6 couleurs */
  palette: string[];
}

const PALETTE_TOKENS = [
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
  "--chart-6",
];

const FALLBACK_FONT = "Atkinson Hyperlegible Mono Variable, ui-monospace, monospace";

/**
 * Valeurs des tokens au moment de l'appel (thème déjà appliqué), lues sur <body> : dans
 * l'application, AppShell y pose ses jetons (data-shell="terminal") ; lu sur
 * <html>, le graphique prenait le fond gris et la police de la partie publique (EXT-241, partie D).
 */
export function readChartColors(root: HTMLElement = document.body): ChartColors {
  const style = getComputedStyle(root);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    marker: token("--warning"),
    neutralMarker: token("--text"),
    background: token("--surface-1"),
    text: token("--text-muted"),
    grid: token("--border"),
    gain: token("--gain"),
    loss: token("--loss"),
    line: token("--chart-1"),
    font: token("--font-mono") || FALLBACK_FONT,
    palette: PALETTE_TOKENS.map(token),
  };
}

const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const VOLUME_OPACITY = 0.45;

/** « #2bd4a4 » et 0,45 → « rgba(43, 212, 164, 0.45) » ; une autre écriture est rendue telle quelle. */
export function withOpacity(color: string, opacity: number): string {
  const match = HEX_COLOR.exec(color);
  if (match === null) {
    return color;
  }
  const [red, green, blue] = match.slice(1).map((hex) => Number.parseInt(hex, 16));
  return `rgba(${String(red)}, ${String(green)}, ${String(blue)}, ${String(opacity)})`;
}

/**
 * Couleur d'une barre de volume : celle de sa bougie, à demi transparente (le volume reste
 * secondaire). Le sens est aussi porté par la bougie elle-même : la couleur n'est jamais le seul
 * signal (docs/02 §6).
 */
export function volumeColor(isUp: boolean, colors: ChartColors): string {
  return withOpacity(isUp ? colors.gain : colors.loss, VOLUME_OPACITY);
}
