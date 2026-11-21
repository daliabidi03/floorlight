import { describe, expect, it } from "vitest";

import { csvDecimal, type CsvColumn, escapeCell, parseCsv, toCsv } from "./csv";

interface Trade {
  symbol: string;
  note: string;
}

const columns: CsvColumn<Trade>[] = [
  { header: "Actif", value: (trade) => trade.symbol },
  { header: "Note", value: (trade) => trade.note },
];

describe("export CSV", () => {
  it("commence par la marque BOM pour qu'Excel lise les accents", () => {
    expect(toCsv(columns, []).startsWith("﻿")).toBe(true);
  });

  it("sépare les colonnes par un point-virgule et les lignes par CRLF", () => {
    const csv = toCsv(columns, [{ symbol: "EURUSD", note: "achat" }]);

    expect(csv.slice(1)).toBe("Actif;Note\r\nEURUSD;achat");
  });

  it("protège les cellules qui contiennent un séparateur, un guillemet ou un retour à la ligne", () => {
    const csv = toCsv(columns, [{ symbol: "AAPL", note: 'prix "limite"; 1 234,56\nsuite' }]);

    expect(csv.split("\r\n")[1]).toBe('AAPL;"prix ""limite""; 1 234,56\nsuite"');
  });

  it("neutralise une cellule qui commencerait une formule, mais garde un nombre négatif", () => {
    expect(escapeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(escapeCell("+33 6 00")).toBe("'+33 6 00");
    expect(escapeCell("@SOMME(A1)")).toBe("'@SOMME(A1)");
    expect(escapeCell("-cmd")).toBe("'-cmd");
    // Un nombre en notation scientifique reste un nombre (export détaillé, EXT-79)
    expect(escapeCell("-1,2e-05")).toBe("-1,2e-05");
    expect(escapeCell("-0,1534")).toBe("-0,1534");
    expect(escapeCell("-12")).toBe("-12");
  });

  it("écrit les nombres avec une virgule décimale, pour qu'Excel en français les lise comme des nombres", () => {
    expect(csvDecimal("1823.50")).toBe("1823,50");
    expect(csvDecimal(-0.1534)).toBe("-0,1534");
    expect(csvDecimal("12")).toBe("12");
    expect(csvDecimal(null)).toBe("");
  });
});

describe("lecture CSV (EXT-229)", () => {
  it("relit un CSV du serveur : marque BOM, « ; », guillemets doublés et retours à la ligne", () => {
    const text =
      '\uFEFFColonne;Définition\r\nPrix;"Prix obtenu, ""moyen"" ; frais exclus"\r\nNote;"Deux\nlignes"\r\n';
    expect(parseCsv(text)).toEqual([
      ["Colonne", "Définition"],
      ["Prix", 'Prix obtenu, "moyen" ; frais exclus'],
      ["Note", "Deux\nlignes"],
    ]);
  });

  it("relit ce qu'écrit toCsv", () => {
    const columns: CsvColumn<{ name: string }>[] = [{ header: "Nom", value: (row) => row.name }];
    const written = toCsv(columns, [{ name: 'A ; "B"' }]);
    expect(parseCsv(written)).toEqual([["Nom"], ['A ; "B"']]);
  });
});
