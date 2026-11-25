import { describe, expect, it } from "vitest";

import { splitTakeaway } from "./takeaway";

describe("ligne « À retenir » courte (EXT-87)", () => {
  it("garde une phrase courte entière", () => {
    expect(splitTakeaway("le portefeuille a gagné 2 % cette semaine")).toEqual({
      visible: "le portefeuille a gagné 2 % cette semaine",
      isComplete: true,
    });
  });

  it("montre la première proposition d'une phrase longue, avant le point-virgule", () => {
    const text =
      "une limite est dépassée en ce moment ; un achat qui alourdirait une part au-delà du seuil de blocage est refusé";

    expect(splitTakeaway(text)).toEqual({
      visible: "une limite est dépassée en ce moment.",
      isComplete: false,
    });
  });

  it("se replie sur les deux-points quand il n'y a pas de point-virgule", () => {
    const text =
      "tout le portefeuille est en liquidités : rien n'est encore exposé aux variations des marchés, ni au change, ni aux taux";

    expect(splitTakeaway(text).visible).toBe("tout le portefeuille est en liquidités.");
  });

  it("garde la première phrase entière quand elle est courte, la réponse comprise", () => {
    const text =
      "Le défi le plus réussi : « Premier ordre », par 12 comptes. Personne n'a encore réussi « Sur le podium ».";

    expect(splitTakeaway(text).visible).toBe(
      "Le défi le plus réussi : « Premier ordre », par 12 comptes.",
    );
  });

  it("ne montre jamais une annonce sans sa réponse (EXT-241, V-28)", () => {
    const gap =
      "Écart de 3,0 points en défaveur de Banques conventionnelles tunisiennes (19), d'abord par : risque de crédit.";
    const widest =
      "Le plus grand écart : Banque nationale agricole, de 12,0 % à 9,0 % en fin de scénario, trois ans plus tard.";

    expect(splitTakeaway(gap).visible).not.toMatch(/d'abord par\.$/);
    expect(splitTakeaway(gap).visible).toContain("risque de crédit");
    expect(splitTakeaway(widest).visible).not.toBe("Le plus grand écart.");
    expect(splitTakeaway(widest).visible).toContain("Banque nationale agricole");
  });

  it("passe une proposition trop courte et prend la suivante", () => {
    const text =
      "Call couvert : à l'échéance, elle gagne si le cours finit plus haut ; sinon la prime amortit la baisse";

    expect(splitTakeaway(text).visible).toBe(
      "Call couvert : à l'échéance, elle gagne si le cours finit plus haut.",
    );
  });

  it("ne coupe jamais au milieu d'une idée : sans proposition courte, la phrase reste entière", () => {
    const text =
      "Du 22/10/2026 au 26/10/2026 le cours a progressé de façon régulière avant de reculer nettement en fin de période sous la pression des ventes";

    expect(splitTakeaway(text)).toEqual({ visible: text, isComplete: true });
  });
});
