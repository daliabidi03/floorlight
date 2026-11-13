/**
 * La chorégraphie de l'accueil (ADR-063) : des fonctions pures, sans navigateur. Le gestionnaire de
 * défilement mesure, ces fonctions calculent, le CSS anime à partir de `--p`.
 */

/** Les quatre classes d'actifs de l'étage « Quatre marchés », une ligne chacune. */
export const MARKET_ROWS = 4;

/** Décalage entre deux mots d'un titre qui monte (spécification de l'accueil). */
export const WORD_STAGGER_MS = 38;

/** Décalage entre deux éléments voisins (ligne, colonne, cellule) : de 40 à 90 ms par rang. */
export const ATOM_STAGGER_MS = { min: 40, max: 90 } as const;

/** Part visible d'un élément pour qu'il apparaisse (un seul IntersectionObserver). */
export const REVEAL_THRESHOLD = 0.12;

/** Au-delà de cette progression, le bloc de texte de l'ouverture est effacé : il ne se tabule plus. */
export const HERO_FADED_AT = 0.7;

/** Largeur moyenne d'une capitale de Bodoni Moda, en em : sert à tenir le mot-logo sur une ligne. */
const BODONI_AVERAGE_ADVANCE = 0.6;
/** Part de la largeur de l'écran que le mot-logo peut occuper. */
const WORDMARK_WIDTH_VW = 88;

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

/**
 * Progression d'un étage épinglé, de 0 à 1 : 0 quand son haut atteint le haut de l'écran, 1 quand son
 * bas atteint le bas de l'écran. Un étage pas plus haut que l'écran n'a pas de course : il est à 0
 * avant d'arriver en haut, à 1 ensuite.
 */
export function stageProgress(top: number, height: number, viewportHeight: number): number {
  const travel = height - viewportHeight;
  if (travel <= 0) {
    return top <= 0 ? 1 : 0;
  }
  return clamp(-top / travel, 0, 1);
}

/** Progression de toute la page, de 0 (en haut) à 1 (tout en bas) : la barre de progression. */
export function pageProgress(
  scrollTop: number,
  scrollHeight: number,
  viewportHeight: number,
): number {
  const travel = scrollHeight - viewportHeight;
  return travel <= 0 ? 1 : clamp(scrollTop / travel, 0, 1);
}

/**
 * Passage d'un élément dans l'écran, de 0 à 1 (EXT-93) : 0 quand son haut touche le bas de l'écran,
 * 1 quand son bas quitte le haut. Sert aux photos en parallaxe et au ruban du résumé, qui glissent
 * pendant tout leur passage, épinglés ou non.
 */
export function viewProgress(top: number, height: number, viewportHeight: number): number {
  const travel = viewportHeight + height;
  return travel <= 0 ? 0 : clamp((viewportHeight - top) / travel, 0, 1);
}

/** Durée d'un chiffre qui compte jusqu'à sa valeur en apparaissant (EXT-93). */
export const COUNT_DURATION_MS = 1100;

/** Le compte ralentit en approchant de sa valeur (cubique, sans rebond). */
export function countEasing(progress: number): number {
  const remaining = 1 - clamp(progress, 0, 1);
  return 1 - remaining ** 3;
}

/**
 * Nombre de lignes allumées de l'étage « Quatre marchés » : floor(p × 4) donne la dernière ligne
 * allumée, les précédentes restent allumées. La première l'est dès l'arrivée.
 */
export function litRowCount(progress: number, rows: number = MARKET_ROWS): number {
  return clamp(Math.floor(clamp(progress, 0, 1) * rows) + 1, 1, rows);
}

/**
 * Taille du mot-logo selon son nombre de caractères : jamais coupé, quelle que soit la largeur de
 * l'écran. Bodoni est large (environ 0,6 em par lettre) : une taille en vw qui convient à cinq
 * lettres déborderait avec dix.
 */
export function wordmarkFontSize(text: string): string {
  const width = text.length * BODONI_AVERAGE_ADVANCE;
  return `min(clamp(3.5rem, 34vw, 20rem), calc(${String(WORDMARK_WIDTH_VW)}vw / ${width.toFixed(2)}))`;
}

/** Délai d'apparition d'un élément selon son rang parmi ses voisins (`--d`), en millisecondes. */
export function atomDelay(index: number, stepMs: number = ATOM_STAGGER_MS.min): number {
  return Math.max(index, 0) * clamp(stepMs, ATOM_STAGGER_MS.min, ATOM_STAGGER_MS.max);
}

/** Une espace ordinaire avant « : ; ? ! » devient insécable : la ponctuation ne part pas seule à la ligne. */
const SPACE_BEFORE_HIGH_PUNCTUATION = / ([:;?!»])/g;
/** Seules les espaces ordinaires séparent deux mots : l'espace insécable les garde ensemble. */
const BREAKING_SPACES = /[ \t\n]+/;

/** Les règles de l'espace insécable du français, avec l'espace que Bodoni Moda dessine (U+00A0). */
export function withFrenchSpacing(text: string): string {
  return text.replace(SPACE_BEFORE_HIGH_PUNCTUATION, "\u00a0$1");
}

/** Les mots d'un texte, dans l'ordre, sans espaces vides ; « marché : » reste un seul mot. */
export function wordsOf(text: string): string[] {
  return withFrenchSpacing(text)
    .split(BREAKING_SPACES)
    .filter((word) => word !== "");
}

/** Le rang du premier mot de chaque morceau d'une phrase : les décalages continuent d'un morceau à l'autre. */
export function wordOffsets(texts: string[]): number[] {
  return texts.map((_, index) =>
    texts.slice(0, index).reduce((total, text) => total + wordsOf(text).length, 0),
  );
}
