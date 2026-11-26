/**
 * Le monogramme d'un instrument sans image (EXT-65) : toujours deux lettres, le même repli pour
 * tous (EXT-242, « D » seul pour Datadog). Les initiales des deux premiers mots du nom (« Société
 * Tunisienne de Verreries » → « ST »), les deux premières lettres d'un nom d'un seul mot
 * (« Datadog » → « DA »), sinon les deux premiers caractères du symbole.
 */
export function monogramOf(name: string, symbol: string): string {
  const words = name.split(/[\s\-/'’.,()]+/).filter((word) => /^\p{L}/u.test(word));
  const initials =
    words.length === 1
      ? (words[0] ?? "").slice(0, 2)
      : words
          .slice(0, 2)
          .map((word) => word.charAt(0))
          .join("");
  return (initials.length > 0 ? initials : symbol.slice(0, 2)).toLocaleUpperCase("fr-FR");
}
