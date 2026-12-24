import { afterEach, describe, expect, it } from "vitest";

import { readChartColors } from "./chart-theme";

describe("couleurs des graphiques dans l'application connectée (EXT-241, partie D)", () => {
  afterEach(() => {
    document.documentElement.style.removeProperty("--surface-1");
    document.documentElement.style.removeProperty("--font-mono");
    document.body.style.removeProperty("--surface-1");
    document.body.style.removeProperty("--font-mono");
  });

  it("lit les jetons du terminal posés sur <body>, pas ceux de la partie publique", () => {
    // La partie publique sur <html>, le terminal sur <body> (AppShell, data-shell="terminal")
    document.documentElement.style.setProperty("--surface-1", "#131315");
    document.documentElement.style.setProperty(
      "--font-mono",
      "Atkinson Hyperlegible Next Variable",
    );
    document.body.style.setProperty("--surface-1", "#101927");
    document.body.style.setProperty("--font-mono", "JetBrains Mono Variable");

    const colors = readChartColors();

    expect(colors.background).toBe("#101927");
    expect(colors.font).toBe("JetBrains Mono Variable");
  });
});
