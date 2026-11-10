/**
 * Le monogramme d'un instrument sans image (EXT-65) : les initiales des deux premiers mots de son
 * nom (« Société Tunisienne de Verreries » → « ST »), sinon les deux premiers caractères du symbole.
 */
export function monogramOf(name: string, symbol: string): string {
  const words = name.split(/[\s\-/'’.,()]+/).filter((word) => /^\p{L}/u.test(word));
  const initials = words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("");
  return (initials.length > 0 ? initials : symbol.slice(0, 2)).toLocaleUpperCase("fr-FR");
}
