import { describe, expect, it } from "vitest";

import { readPage } from "./page-reading";

function main(html: string): HTMLElement {
  const element = document.createElement("main");
  element.innerHTML = html;
  return element;
}

describe("Comment lire cette page ? (EXT-150)", () => {
  it("lit les blocs dans l'ordre, la nature des données et les sources citées", () => {
    const reading = readPage(
      main(`
        <h1>Mes portefeuilles</h1>
        <h2>Valeur</h2><span data-data-kind="simulated">Simulé</span>
        <h2><span class="sr-only">caché</span></h2>
        <div class="sr-only"><h2>Pour les lecteurs d'écran</h2></div>
        <h2>Diversification</h2><span data-data-kind="real-delayed">Réel différé</span>
        <span data-data-kind="simulated">Simulé</span>
        <a href="https://www.bct.gov.tn/">Banque centrale de Tunisie</a>
        <a href="https://www.bct.gov.tn/">BCT</a>
        <a href="/markets">Marchés</a>
      `),
    );

    expect(reading.blocks.map((block) => block.title)).toEqual(["Valeur", "Diversification"]);
    expect(reading.natures).toHaveLength(2);
    expect(reading.sources).toEqual([
      { label: "Banque centrale de Tunisie", href: "https://www.bct.gov.tn/" },
    ]);
  });

  it("rend une lecture vide sans page", () => {
    expect(readPage(null)).toEqual({ blocks: [], natures: [], sources: [] });
  });
});
