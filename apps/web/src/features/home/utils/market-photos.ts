interface MarketPhoto {
  /** L'adresse sans sa taille ni son format. */
  path: string;
  alt: string;
  caption: string;
}

/** Les photos de l'étage « Quatre marchés », dans l'ordre de ses lignes (docs/medias-accueil.md). */
export const MARKET_PHOTOS: MarketPhoto[] = [
  {
    path: "/media/accueil/parquet-nyse-1963",
    alt: "Photo d'archive en noir et blanc : des agents de change sur le parquet du New York Stock Exchange en 1963, l'un lève un ordre de la main.",
    caption: "New York, 1963 · T. J. O'Halloran",
  },
  {
    path: "/media/accueil/colonnes",
    alt: "Les colonnes de pierre d'une banque, à Londres.",
    caption: "Londres · Kate Strilchuk",
  },
  {
    path: "/media/accueil/ble",
    alt: "Un champ de blé mûr, en gros plan.",
    caption: "Champ de blé · Disha Sheta",
  },
  {
    path: "/media/accueil/billets",
    alt: "Des billets de banque de plusieurs pays, posés les uns sur les autres.",
    caption: "Billets du monde · Pratikxox",
  },
];
