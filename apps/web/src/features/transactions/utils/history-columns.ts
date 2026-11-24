/** Une colonne du registre : sa clé, son titre, et si elle reste toujours affichée. */
export interface HistoryColumn {
  key: string;
  header: string;
  isRequired?: boolean;
}

/**
 * Les colonnes du registre (TRD-05), dans l'ordre (EXT-231) : la date et l'instrument disent de
 * quelle ligne il s'agit, ils restent toujours ; les autres se masquent au choix, toutes visibles
 * d'abord. Aucune n'est retirée.
 */
export const HISTORY_COLUMNS: readonly HistoryColumn[] = [
  { key: "executedAt", header: "Exécutée le", isRequired: true },
  { key: "portfolio", header: "Portefeuille" },
  { key: "symbol", header: "Instrument", isRequired: true },
  { key: "side", header: "Sens" },
  { key: "orderType", header: "Type d'ordre" },
  { key: "quantity", header: "Quantité" },
  { key: "price", header: "Prix" },
  { key: "priceSource", header: "Source du prix" },
  { key: "notional", header: "Montant" },
  { key: "commission", header: "Frais" },
];

export const ALL_HISTORY_COLUMNS: readonly string[] = HISTORY_COLUMNS.map((column) => column.key);
