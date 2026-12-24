/** Une colonne du registre : sa clé, son titre, et si elle reste toujours affichée. */
export interface HistoryColumn {
  key: string;
  header: string;
  isRequired?: boolean;
}

/**
 * Les colonnes du registre (TRD-05), dans l'ordre (EXT-231) : la date et l'instrument disent de
 * quelle ligne il s'agit, ils restent toujours ; les autres se masquent au choix. Les chiffres passent avant l'origine : le montant reste à l'écran
 * quand le tableau défile en largeur.
 */
export const HISTORY_COLUMNS: readonly HistoryColumn[] = [
  { key: "executedAt", header: "Exécutée le", isRequired: true },
  { key: "symbol", header: "Instrument", isRequired: true },
  { key: "side", header: "Sens" },
  { key: "quantity", header: "Quantité" },
  { key: "price", header: "Prix" },
  { key: "notional", header: "Montant" },
  { key: "commission", header: "Frais" },
  { key: "orderType", header: "Type d'ordre" },
  { key: "portfolio", header: "Portefeuille" },
  { key: "priceSource", header: "Source du prix" },
];

export const ALL_HISTORY_COLUMNS: readonly string[] = HISTORY_COLUMNS.map((column) => column.key);

/**
 * Le tableau à l'ouverture (revue du 23/12/2026) : sans le portefeuille ni la source du prix, qui
 * sont dans « Ouvrir » et dans « Colonnes ». Avec elles, la dernière colonne était coupée à 1 280,
 * 1 440 et 1 536 px. Les cartes, elles, ont la place de tout dire.
 */
const DETAIL_ONLY = new Set(["portfolio", "priceSource"]);
export const TABLE_HISTORY_COLUMNS: readonly string[] = ALL_HISTORY_COLUMNS.filter(
  (key) => !DETAIL_ONLY.has(key),
);
