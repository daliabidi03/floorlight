/**
 * Les chapitres du récit « Comment fonctionne une salle de marché » (ADR-015 D1, EXT-97), dans
 * l'ordre de lecture : une vraie salle, ses bureaux, ses métiers, la vie d'un ordre, le risque.
 */
export const CHAPTERS = [
  { id: "ouverture", number: "00", title: "Ouverture" },
  { id: "trois-bureaux", number: "01", title: "Trois bureaux" },
  { id: "les-metiers", number: "02", title: "Les métiers" },
  { id: "l-ordre", number: "03", title: "La vie d'un ordre" },
  { id: "le-risque", number: "04", title: "Le rôle du risque" },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];

export function chapterOf(id: ChapterId) {
  const chapter = CHAPTERS.find((candidate) => candidate.id === id);
  if (chapter === undefined) {
    throw new Error(`chapitre inconnu : ${id}`);
  }
  return chapter;
}
