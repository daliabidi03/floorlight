import { describe, expect, it } from "vitest";

import type { PositionDebriefResponse } from "@/shared/lib/api/generated/core-api";

import {
  debriefLessons,
  debriefStory,
  dispositionSentence,
  missingStopLossSentence,
  overtradingSentence,
} from "./debrief";

const POSITION: PositionDebriefResponse = {
  positionId: "p1",
  symbol: "KO",
  quantity: "10",
  entryPrice: "100",
  exitPrice: "110",
  currency: "USD",
  referenceCurrency: "USD",
  realizedPnl: "96",
  fees: "4",
  openedAt: "2026-11-02T10:00:00Z",
  closedAt: "2026-11-04T10:00:00Z",
  exitSource: "MANUAL",
  executionCount: 2,
  hasStopLoss: true,
};

function spaced(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("le récit d'une position fermée (EXT-03)", () => {
  it("raconte l'achat, la vente, le mouvement et le résultat", () => {
    const [opening, move, outcome, exit] = debriefStory(POSITION).map(spaced);

    expect(opening).toBe("Vous avez acheté 10 KO à 100 USD et revendu à 110 USD, 2 j plus tard.");
    expect(move).toBe("Entre ces deux prix moyens, le cours a varié de +10,0 %.");
    expect(outcome).toBe("La position rapporte 96,00 USD, après 4,00 USD de frais.");
    expect(exit).toBe("Vous avez fermé la position vous-même.");
  });

  it("dit qu'une perte coûte, sans signe moins dans la phrase", () => {
    const [, , outcome] = debriefStory({ ...POSITION, realizedPnl: "-12.50" }).map(spaced);

    expect(outcome).toBe("La position coûte 12,50 USD, après 4,00 USD de frais.");
  });

  it("nomme la protection qui a vendu", () => {
    expect(debriefStory({ ...POSITION, exitSource: "STOP_LOSS" })[3]).toContain("stop-loss");
    expect(debriefStory({ ...POSITION, exitSource: "TAKE_PROFIT" })[3]).toContain("take-profit");
    expect(debriefStory({ ...POSITION, exitSource: "TRAILING_STOP" })[3]).toContain("suiveur");
  });

  it("ne retient rien d'une position protégée et peu chargée", () => {
    expect(debriefLessons(POSITION)).toEqual([]);
  });

  it("retient l'absence de stop-loss et le poids des frais", () => {
    // 4 de net et 6 de frais : 6 / 10 = 60 % du gain avant frais
    const lessons = debriefLessons({
      ...POSITION,
      hasStopLoss: false,
      realizedPnl: "4",
      fees: "6",
    }).map(spaced);

    expect(lessons).toEqual([
      "Aucun stop-loss ne la couvrait : rien n'aurait limité une forte baisse.",
      "Les frais ont pris 60 % du gain avant frais.",
    ]);
  });
});

describe("les habitudes lues (EXT-03)", () => {
  it("donne le chiffre qui fonde le sur-trading", () => {
    expect(
      spaced(overtradingSentence({ verdict: "DETECTED", feeShare: 0.35, busiestWeek: 4 })),
    ).toBe(
      "Au plus 4 positions fermées en 7 jours, et 35 % des gains avant frais partis en frais.",
    );
  });

  it("le dit quand aucun gain ne permet de mesurer les frais", () => {
    expect(
      overtradingSentence({ verdict: "NOT_ENOUGH_DATA", feeShare: null, busiestWeek: 1 }),
    ).toContain("aucun gain");
  });

  it("compare la détention des gains et des pertes", () => {
    expect(
      spaced(
        dispositionSentence({
          verdict: "DETECTED",
          gainHours: 4,
          lossHours: 48,
          gains: 3,
          losses: 3,
        }),
      ),
    ).toBe("Gains gardés 4,0 h en moyenne, pertes gardées 2,0 j.");
  });

  it("dit ce qui manque quand il n'y a ni gain ni perte à comparer", () => {
    expect(
      dispositionSentence({
        verdict: "NOT_ENOUGH_DATA",
        gainHours: 2,
        lossHours: 0,
        gains: 2,
        losses: 0,
      }),
    ).toContain("au moins 3 de chaque");
  });

  it("donne la part des positions sans stop-loss", () => {
    expect(spaced(missingStopLossSentence({ verdict: "DETECTED", unprotectedShare: 0.75 }))).toBe(
      "75 % de vos positions fermées n'avaient aucun stop-loss.",
    );
  });
});
