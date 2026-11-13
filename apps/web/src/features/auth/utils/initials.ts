/** Les initiales d'un pseudonyme : deux lettres au plus, en capitales (« Trader démo » → « TD »). */
export function initialsOf(name: string | null): string {
  if (name === null || name.trim() === "") {
    return "";
  }
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("fr-FR"))
    .join("");
}
