/** Les chapitres du récit de la page d'accueil (ADR-015 D1), dans l'ordre de lecture. */
export const CHAPTERS = [
  { id: "ouverture", number: "00", title: "Ouverture" },
  { id: "le-prix", number: "01", title: "Le prix" },
  { id: "l-ordre", number: "02", title: "L'ordre" },
  { id: "le-risque", number: "03", title: "Le risque" },
  { id: "l-apprentissage", number: "04", title: "L'apprentissage" },
  { id: "ia-et-explicabilite", number: "05", title: "L'IA et l'explicabilité" },
  { id: "banques-et-assurance", number: "06", title: "Les banques sous stress et l'assurance" },
  { id: "sous-le-capot", number: "07", title: "Sous le capot" },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];

export function chapterOf(id: ChapterId) {
  const chapter = CHAPTERS.find((candidate) => candidate.id === id);
  if (chapter === undefined) {
    throw new Error(`chapitre inconnu : ${id}`);
  }
  return chapter;
}
