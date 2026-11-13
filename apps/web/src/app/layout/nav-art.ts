/**
 * Les petites images de la barre latérale (EXT-89, ADR-065 D2) : Fluent Emoji 3D de Microsoft
 * (licence MIT, `public/media/nav/LICENSE-fluent-emoji.txt`), choisies avec la critique
 * indépendante. Un seul jeu, restreint aux tons chauds et neutres pour ne pas concurrencer l'or de
 * l'accent ; le bleu du bouclier est la seule exception. Chaque fichier fait 48 px, affiché à 22 px.
 *
 * `name` est le nom de l'image : il sert à la liste des crédits et au test qui vérifie que chaque
 * entrée de la barre a la sienne. Dans la barre, l'image est décorative : le libellé de l'entrée
 * suffit au lecteur d'écran.
 */
export interface NavArt {
  file: string;
  name: string;
}

export const NAV_ART: Record<string, NavArt> = {
  "/dashboard": { file: "bar-chart", name: "Graphique en barres" },
  "/markets": { file: "chart-increasing", name: "Courbe qui monte" },
  "/trade": { file: "coin", name: "Pièce d'or" },
  "/portfolios": { file: "money-bag", name: "Sac d'argent" },
  "/transactions": { file: "scroll", name: "Parchemin" },
  "/strategies": { file: "control-knobs", name: "Boutons de réglage" },
  "/ai-agent": { file: "robot", name: "Robot" },
  "/my-analyses": { file: "clipboard", name: "Presse-papiers" },
  "/academy": { file: "open-book", name: "Livre ouvert" },
  "/game-room": { file: "game-die", name: "Dé" },
  "/arena": { file: "trophy", name: "Trophée" },
  "/academy/learners": { file: "bookmark-tabs", name: "Pages à onglets" },
  "/stress-testing": { file: "classical-building", name: "Édifice à colonnes" },
  "/stress-testing/scenarios-and-thresholds": { file: "balance-scale", name: "Balance" },
  "/actuarial": { file: "shield", name: "Bouclier" },
  "/admin/users": { file: "key", name: "Clé" },
  "/admin/market-data": { file: "newspaper", name: "Journal" },
  "/admin/learning-content": { file: "memo", name: "Mémo" },
  "/admin/ai-data": { file: "card-index-dividers", name: "Intercalaires" },
  "/admin/ai-models": { file: "light-bulb", name: "Ampoule" },
  "/admin/market-scenarios": { file: "compass", name: "Boussole" },
  "/admin/simulation-settings": { file: "gear", name: "Engrenage" },
  "/admin/players": { file: "crown", name: "Couronne" },
  "/admin/announcements": { file: "megaphone", name: "Mégaphone" },
  "/admin/results": { file: "hourglass-done", name: "Sablier" },
  "/admin/statistics": { file: "magnifying-glass-tilted-left", name: "Loupe" },
  "/admin/supervision": { file: "satellite-antenna", name: "Antenne" },
  "/admin/audit-log": { file: "receipt", name: "Reçu" },
};

/** L'adresse du fichier d'une image de la barre. */
export function navArtUrl(art: NavArt): string {
  return `/media/nav/${art.file}.webp`;
}
