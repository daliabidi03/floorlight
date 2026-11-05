import { normalizeForSearch } from "@/shared/lib/search-text";

export interface ComboboxOption {
  value: string;
  label: string;
  /** Précision affichée dans la liste, à droite du libellé (classe d'actif, devise). */
  detail?: string;
}

const EXACT_CODE = 0;
const CODE_PREFIX = 1;
const ANYWHERE = 2;

/** Rang d'une proposition : un code exact passe devant un nom qui contient la saisie. */
function rankOf(option: ComboboxOption, needle: string): number | null {
  const code = normalizeForSearch(option.value);
  if (code === needle) {
    return EXACT_CODE;
  }
  if (code.startsWith(needle)) {
    return CODE_PREFIX;
  }
  const isFound = code.includes(needle) || normalizeForSearch(option.label).includes(needle);
  return isFound ? ANYWHERE : null;
}

/**
 * Propositions pour une saisie, les plus proches d'abord : taper « ko » trouve KO avant « Kokusai ».
 * Une saisie vide propose le début de la liste.
 */
export function matchingOptions(
  options: ComboboxOption[],
  text: string,
  limit: number,
): ComboboxOption[] {
  const needle = normalizeForSearch(text);
  if (needle === "") {
    return options.slice(0, limit);
  }
  return options
    .flatMap((option) => {
      const rank = rankOf(option, needle);
      return rank === null ? [] : [{ option, rank }];
    })
    .sort((first, second) => first.rank - second.rank)
    .slice(0, limit)
    .map(({ option }) => option);
}
