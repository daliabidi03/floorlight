import { describe, expect, it } from "vitest";

import { formatDateValue, maskDateText, parseDateText } from "./date-input";

describe("saisie d'une date en français (EXT-243, A.2 n° 10)", () => {
  it("met en forme les chiffres tapés, barres et heure comprises", () => {
    expect(maskDateText("26", false)).toBe("26");
    expect(maskDateText("2611", false)).toBe("26/11");
    expect(maskDateText("26112026", false)).toBe("26/11/2026");
    expect(maskDateText("26/11/2026 extra 99", false)).toBe("26/11/2026");
    expect(maskDateText("261120261430", true)).toBe("26/11/2026 14:30");
    expect(maskDateText("2611202614", true)).toBe("26/11/2026 14");
  });

  it("affiche la valeur du formulaire en jj/mm/aaaa", () => {
    expect(formatDateValue("2026-11-26", false)).toBe("26/11/2026");
    expect(formatDateValue("2026-12-27T18:00", true)).toBe("27/12/2026 18:00");
    expect(formatDateValue("", false)).toBe("");
  });

  it("rend la valeur du navigateur pour une date complète et réelle, sinon rien", () => {
    expect(parseDateText("26/11/2026", false)).toBe("2026-11-26");
    expect(parseDateText("29/02/2028", false)).toBe("2028-02-29");
    expect(parseDateText("27/12/2026 18:00", true)).toBe("2026-12-27T18:00");
    expect(parseDateText("31/02/2026", false)).toBeNull();
    expect(parseDateText("29/02/2027", false)).toBeNull();
    expect(parseDateText("26/11/20", false)).toBeNull();
    expect(parseDateText("27/12/2026 24:00", true)).toBeNull();
    expect(parseDateText("2026-11-26", false)).toBeNull();
  });
});
