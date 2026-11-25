import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Les étapes d'un concours, dans l'ordre du guide de l'Arène (EXT-83) : 0 « Choisir », 1
 * « S'inscrire », 2 « Trader », 3 « Suivre », 4 « Finir ». Sur la liste des concours, aucune
 * étape n'est marquée : elle dépend de chaque concours (EXT-239).
 */
const JOIN = 1;
const TRADE = 2;
const FINISH = 4;

/**
 * Où l'élève en est dans un concours : s'inscrire, trader (dès l'inscription, même avant
 * l'ouverture), ou lire le classement final. Le choix du concours est fait : il est sur sa page.
 */
export function competitionStep(
  competition: Pick<CompetitionResponse, "status" | "isArchived" | "myEntry">,
): number {
  if (competition.status === "FINISHED" || competition.isArchived) {
    return FINISH;
  }
  return competition.myEntry === null ? JOIN : TRADE;
}
