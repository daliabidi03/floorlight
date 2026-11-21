import { downloadBlob } from "./download";

/**
 * Export CSV des tableaux (docs/02 §6, règle 7). Séparateur « ; » et marque BOM UTF-8 :
 * c'est ce qu'attend Excel en français, où la virgule est le séparateur décimal.
 */

export const CSV_SEPARATOR = ";";
const UTF8_BOM = "﻿";

export interface CsvColumn<Row> {
  header: string;
  value: (row: Row) => string;
}

/** Début d'une formule pour un tableur (CWE-1236) ; un nombre négatif n'en est pas une. */
const FORMULA_START = /^[=+\-@\t\r]/;
const NUMBER = /^-?\d+([.,]\d+)?([eE][+-]?\d+)?$/;

/**
 * Une cellule sûre pour un tableur : celle qui commencerait une formule est précédée d'une
 * apostrophe (affichée, jamais exécutée), comme dans les exports du serveur (`CsvDocument`).
 */
export function escapeCell(cell: string): string {
  const safe = FORMULA_START.test(cell) && !NUMBER.test(cell) ? `'${cell}` : cell;
  const mustBeQuoted = /[";\n\r]/.test(safe);
  const escaped = safe.replace(/"/g, '""');
  return mustBeQuoted ? `"${escaped}"` : escaped;
}

export function toCsv<Row>(columns: CsvColumn<Row>[], rows: Row[]): string {
  const lines = [
    columns.map((column) => escapeCell(column.header)).join(CSV_SEPARATOR),
    ...rows.map((row) =>
      columns.map((column) => escapeCell(column.value(row))).join(CSV_SEPARATOR),
    ),
  ];
  return UTF8_BOM + lines.join("\r\n");
}

/**
 * Un nombre pour Excel en français : virgule décimale, sans espace ni devise (« 1234,56 ») ; sans
 * cela, Excel le lit comme du texte. Vide si la valeur manque.
 */
export function csvDecimal(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  return String(value).replace(".", ",");
}

/** Déclenche le téléchargement d'un fichier CSV dans le navigateur. */
export function downloadCsv(fileName: string, content: string): void {
  downloadBlob(fileName, new Blob([content], { type: "text/csv;charset=utf-8" }));
}

/**
 * Relit un CSV écrit avec ces règles (séparateur « ; », guillemets doublés, marque BOM) : le
 * dictionnaire des colonnes de l'historique, montré dans un panneau (EXT-229). Une apostrophe de
 * protection en tête de cellule reste telle quelle : c'est un texte, jamais une formule.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;
  const content = text.startsWith(UTF8_BOM) ? text.slice(UTF8_BOM.length) : text;
  for (let index = 0; index < content.length; index += 1) {
    const character = content.charAt(index);
    if (isQuoted) {
      if (character === '"' && content.charAt(index + 1) === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        isQuoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"') {
      isQuoted = true;
    } else if (character === CSV_SEPARATOR) {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && content.charAt(index + 1) === "\n") {
        index += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
