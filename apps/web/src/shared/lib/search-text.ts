/** Texte comparable : sans majuscules ni accents, sans espaces autour. */
export function normalizeForSearch(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
