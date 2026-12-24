import { expect, type Page, test } from "@playwright/test";

import { mockHome } from "./interface-home";
import { isAgainstRunningStack } from "./session";

/**
 * Polices préchargées (public/font-preloads.js, src/styles/fonts.css, ADR-013 D9, ADR-054, ADR-063
 * D3, ADR-064) : exactement les faces du premier écran des pages d'entrée publiques, sur mobile et
 * sur ordinateur. La partie publique a ses titres en Bodoni Moda et son texte en Inter ; l'accueil y
 * ajoute sa police script.
 * - Une face du premier écran qui ne serait pas préchargée arriverait après le premier rendu : en
 *   « optional », le texte garderait la police de secours ; en « swap », il en changerait sous les
 *   yeux (décalage).
 * - Une face préchargée hors du premier écran prendrait au premier rendu une bande passante dont le
 *   code a besoin (Lighthouse mobile, ADR-015 D8).
 */
/** Les pages d'entrée, par groupe de préchargement : l'accueil, puis le reste du site. */
const ENTRY_GROUPS = [
  ["/"],
  ["/login", "/register"],
  ["/about"],
  ["/discover"],
  ["/learn/lecon-exemple"],
];
const VIEWPORTS = [
  { width: 412, height: 823 },
  { width: 1440, height: 900 },
];

/** Le fichier latin de chaque face (public/fonts) : un fichier par police variable et par style. */
const FONT_FILES: Record<string, string> = {
  "Atkinson Hyperlegible Next Variable": "atkinson-hyperlegible-next-latin-wght-normal",
  "Atkinson Hyperlegible Mono Variable": "atkinson-hyperlegible-mono-latin-wght-normal",
  "Inter Variable": "inter-latin-wght-normal",
  "Bodoni Moda Variable": "bodoni-moda-latin-normal",
  "Bodoni Moda Variable italic": "bodoni-moda-latin-italic",
  "Caveat Brush": "caveat-brush-french",
};

/** Le fichier qui sert une famille au premier écran. */
function fontFile(family: string): string {
  const file = FONT_FILES[family];
  if (file === undefined) {
    throw new Error(`Police inattendue au premier écran : ${family}.`);
  }
  return file;
}

/** La face (famille, et « italic » pour un italique) de chaque texte visible au premier écran. */
async function firstScreenFamilies(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const families: string[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      const hasText = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
      );
      const rect = element.getBoundingClientRect();
      const isInFirstScreen = rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 0;
      if (hasText && isInFirstScreen) {
        const style = getComputedStyle(element);
        const [family = ""] = style.fontFamily.split(",");
        const face = family.replaceAll('"', "").trim();
        families.push(style.fontStyle === "italic" ? `${face} italic` : face);
      }
    }
    return families;
  });
}

/** Les fichiers préchargés par public/font-preloads.js, sans le chemin. */
async function preloadedFiles(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator('link[rel="preload"][as="font"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  return hrefs.map((href) => {
    const name = href.split("/").at(-1) ?? "";
    return name.replace(/\.woff2$/, "");
  });
}

test.describe("polices préchargées", () => {
  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockHome(page);
    }
  });

  test("exactement les faces du premier écran des pages publiques", async ({ page }) => {
    for (const pages of ENTRY_GROUPS) {
      const needed = new Set<string>();
      const preloaded = new Set<string>();
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        for (const path of pages) {
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
          for (const family of await firstScreenFamilies(page)) {
            needed.add(fontFile(family));
          }
          for (const file of await preloadedFiles(page)) {
            preloaded.add(file);
          }
        }
      }
      expect([...preloaded].sort(), pages.join(", ")).toEqual([...needed].sort());
    }
  });
});
