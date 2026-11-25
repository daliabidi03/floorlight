/** Une phrase visible compte 15 mots au plus (EXT-87) ; « À retenir : » en prend deux. */
const MAX_VISIBLE_WORDS = 13;
const MIN_CLAUSE_WORDS = 3;
/**
 * Avant des deux-points, une proposition plus courte ou qui finit sur un mot de liaison n'est qu'une
 * annonce : « Le plus grand écart », « …, d'abord par ». Montrée seule, elle taisait la réponse
 * (EXT-241, V-28).
 */
const MIN_CLAUSE_WORDS_BEFORE_COLON = 5;
const ANNOUNCING_WORD =
  /\b(par|de|du|des|à|au|aux|en|pour|sur|avec|dans|le|la|les|un|une|entre|vers)$/i;

function wordsOf(text: string): number {
  return text.split(/\s+/).filter((word) => /\p{L}|\d/u.test(word)).length;
}

/**
 * Une ligne « À retenir » trop longue (EXT-87) : sa première proposition, avant « ; » ou « : »,
 * reste visible ; la phrase entière s'ouvre derrière ⓘ. Rien n'est coupé au milieu d'une idée :
 * sans proposition assez courte, la phrase reste entière (et l'audit la signale pour réécriture).
 */
export function splitTakeaway(text: string): { visible: string; isComplete: boolean } {
  if (wordsOf(text) <= MAX_VISIBLE_WORDS) {
    return { visible: text, isComplete: true };
  }
  // La fin de la première phrase d'abord, puis le point-virgule, puis les deux-points : la première
  // frontière qui laisse une proposition de 3 à 13 mots l'emporte. Couper avant les deux-points
  // peut taire la réponse (« Le défi le plus réussi : … ») : c'est le dernier recours.
  for (const boundary of [/(?<=\.) /g, / ; /g, / : /g]) {
    const isColon = boundary.source === " : ";
    for (const match of text.matchAll(boundary)) {
      const clause = text.slice(0, match.index).trim().replace(/\.$/, "");
      const words = wordsOf(clause);
      if (words > MAX_VISIBLE_WORDS) {
        break;
      }
      const isAnnouncement =
        isColon && (words < MIN_CLAUSE_WORDS_BEFORE_COLON || ANNOUNCING_WORD.test(clause));
      if (words >= MIN_CLAUSE_WORDS && !isAnnouncement) {
        return { visible: `${clause}.`, isComplete: false };
      }
    }
  }
  return { visible: text, isComplete: true };
}
