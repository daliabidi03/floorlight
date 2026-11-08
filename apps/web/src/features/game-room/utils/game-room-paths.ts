/** La Salle des jeux (EXT-37 à EXT-41) : les niveaux, et une partie de niveau. */
export const GAME_ROOM_PATH = "/game-room";

export function gameRunPath(gameRunId: string): string {
  return `${GAME_ROOM_PATH}/runs/${gameRunId}`;
}

/** Le classement de la Salle des jeux, dans l'Arène (EXT-40). */
export const GAME_ROOM_LEADERBOARD_PATH = "/arena?onglet=salle-des-jeux";
