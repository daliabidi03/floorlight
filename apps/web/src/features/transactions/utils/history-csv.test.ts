import { describe, expect, it } from "vitest";

import { fakeExecution } from "@/test/fake-transactions";

import { historyCsv } from "./history-csv";

describe("Export CSV de l'historique (TRD-05)", () => {
  it("écrit une ligne par exécution, nombres lisibles par Excel en français", () => {
    const csv = historyCsv([fakeExecution()], new Map([["p-1", "Croissance"]]));

    const [header, line] = csv.slice(1).split("\r\n");
    expect(header).toBe(
      "Exécutée le (UTC);Portefeuille;Instrument;Sens;Type d'ordre;Origine;Quantité;Prix;Devise;Montant;Frais",
    );
    expect(line).toBe(
      "2026-10-28T14:05:00Z;Croissance;AAPL;Achat;Au marché;Passé par vous;10;182,35;USD;1823,5;1,82",
    );
  });
});
