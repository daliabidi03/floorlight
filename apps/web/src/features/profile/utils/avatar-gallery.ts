/** Le nom de chaque avatar de la galerie, pour les lecteurs d'écran (clés servies par core-api). */
export const GALLERY_LABELS: Readonly<Record<string, string>> = {
  fox: "Renard",
  owl: "Hibou",
  lion: "Lion",
  panda: "Panda",
  turtle: "Tortue",
  eagle: "Aigle",
  bear: "Ours",
  rabbit: "Lapin",
  rocket: "Fusée",
  globe: "Globe",
  compass: "Boussole",
  "crystal-ball": "Boule de cristal",
};

export function galleryLabelOf(key: string): string {
  return GALLERY_LABELS[key] ?? key;
}
