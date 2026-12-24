/** La Salle des jeux (EXT-37 à EXT-41) : les niveaux, et une partie de niveau. */
export const GAME_ROOM_PATH = "/game-room";

/** Le test de niveau (EXT-249) : où commencer dans la salle. */
export const PLACEMENT_PATH = `${GAME_ROOM_PATH}/placement`;

/** La salle, ouverte sur le briefing de ce niveau. */
export function levelBriefingPath(levelCode: string): string {
  return `${GAME_ROOM_PATH}?niveau=${levelCode}`;
}

export function gameRunPath(gameRunId: string): string {
  return `${GAME_ROOM_PATH}/runs/${gameRunId}`;
}

/** Le classement de la Salle des jeux, dans l'Arène (EXT-40). */
export const GAME_ROOM_LEADERBOARD_PATH = "/arena?onglet=salle-des-jeux";
