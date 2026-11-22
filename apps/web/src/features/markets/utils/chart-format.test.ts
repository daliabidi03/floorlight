import { TickMarkType, type UTCTimestamp } from "lightweight-charts";
import { describe, expect, it } from "vitest";

import { crosshairTimeFormatter, priceFormatter, tickMarkFormatter } from "./chart-format";
import { volumeColor, withOpacity } from "./chart-theme";

// Mardi 27/10/2026 23:30 UTC : déjà le 28/10 à Tunis (UTC+1), encore le 27/10 à New York
const LATE_EVENING = (Date.UTC(2026, 9, 27, 23, 30) / 1_000) as UTCTimestamp;
const DAY_27 = (Date.UTC(2026, 9, 27) / 1_000) as UTCTimestamp;

function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("axe du temps", () => {
  it("donne les heures dans le fuseau de l'utilisateur pour les bougies intrajournalières", () => {
    const format = tickMarkFormatter("M5", "Africa/Tunis");

    expect(format(LATE_EVENING, TickMarkType.Time)).toBe("00:30");
    expect(format(LATE_EVENING, TickMarkType.DayOfMonth)).toBe("28");
  });

  it("garde le jour d'une bougie journalière, quel que soit le fuseau", () => {
    const format = tickMarkFormatter("D1", "America/New_York");

    expect(format(DAY_27, TickMarkType.DayOfMonth)).toBe("27");
    expect(format(DAY_27, TickMarkType.Month)).toBe("oct.");
    expect(format(DAY_27, TickMarkType.Year)).toBe("2026");
  });

  it("date le réticule au format fr-FR", () => {
    expect(crosshairTimeFormatter("M1", "Africa/Tunis")(LATE_EVENING)).toBe("28/10/2026 00:30");
    expect(crosshairTimeFormatter("W1", "America/New_York")(DAY_27)).toBe("27/10/2026");
  });
});

describe("axe des prix", () => {
  it("affiche les décimales du pas de cotation", () => {
    expect(normalizeSpaces(priceFormatter("0.01")(1234.5))).toBe("1 234,50");
    expect(priceFormatter("0.00001")(1.11306)).toBe("1,11306");
  });
});

describe("couleurs", () => {
  it("rend une couleur des tokens à demi transparente pour les volumes", () => {
    expect(withOpacity("#2bd4a4", 0.45)).toBe("rgba(43, 212, 164, 0.45)");
    expect(withOpacity("rgb(1, 2, 3)", 0.45)).toBe("rgb(1, 2, 3)");
    const colors = {
      background: "",
      text: "",
      grid: "",
      gain: "#0f8a6a",
      loss: "#d64545",
      line: "",
      marker: "#ffaa00",
      neutralMarker: "#ffffff",
      font: "",
      palette: [],
    };
    expect(volumeColor(true, colors)).toBe("rgba(15, 138, 106, 0.45)");
    expect(volumeColor(false, colors)).toBe("rgba(214, 69, 69, 0.45)");
  });
});
