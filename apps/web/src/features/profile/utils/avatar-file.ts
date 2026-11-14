/** Les formats acceptés, les mêmes que le serveur (EXT-102) : il relit l'en-tête du fichier. */
export const AVATAR_MEDIA_TYPES = ["image/jpeg", "image/png"] as const;

/** 2 Mo, la limite du serveur : au-delà, refus avant tout envoi. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/**
 * Ce qui empêche d'envoyer une photo, ou `null` si elle peut partir. Le serveur refait toutes ces
 * vérifications : celles-ci évitent seulement un envoi inutile.
 */
export function avatarFileProblem(file: File): string | null {
  if (!(AVATAR_MEDIA_TYPES as readonly string[]).includes(file.type)) {
    return "Choisissez une image JPEG ou PNG.";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return "Choisissez une image de 2 Mo au plus.";
  }
  if (file.size === 0) {
    return "Ce fichier est vide.";
  }
  return null;
}
