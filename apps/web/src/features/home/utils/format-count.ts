import { formatPlainNumber } from "@/shared/i18n/format";

/** L'espace fine insécable de fr-FR (U+202F), absente de Bodoni Moda. */
const NARROW_NO_BREAK_SPACE = /\u202f/g;
/** L'espace insécable (U+00A0), que Bodoni Moda dessine : « 1 105 » ne se coupe jamais. */
const NO_BREAK_SPACE = "\u00a0";

/**
 * Un nombre entier de l'accueil au format fr-FR (ADR-063 D3) : le séparateur des milliers devient
 * l'espace insécable, sinon il disparaîtrait dans la police de la page (« 1105 »).
 */
export function formatCount(value: number): string {
  return formatPlainNumber(value).replace(NARROW_NO_BREAK_SPACE, NO_BREAK_SPACE);
}
