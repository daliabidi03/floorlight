import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { NAVIGATION } from "../navigation";
import { NAV_ART } from "./nav-art";

describe("images de la barre latérale (EXT-89)", () => {
  it("chaque entrée a son image, nommée, et son fichier existe", () => {
    const entries = NAVIGATION.flatMap((group) => group.screens);

    for (const { path } of entries) {
      const art = NAV_ART[path];
      expect(art, path).toBeDefined();
      expect(art?.name.length, path).toBeGreaterThan(0);
      const file = resolve(__dirname, `../../../public/media/nav/${art?.file ?? ""}.webp`);
      expect(existsSync(file), file).toBe(true);
    }
  });

  it("un seul jeu : aucune image en double dans la barre", () => {
    const files = Object.values(NAV_ART).map((art) => art.file);

    expect(new Set(files).size).toBe(files.length);
  });
});
