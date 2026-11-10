import { expect, type Page, test } from "@playwright/test";

import { mockHome } from "./interface-home";
import { isAgainstRunningStack } from "./session";

/**
 * Polices préchargées (index.html, src/styles/fonts.css, ADR-013 D9, ADR-054) : exactement les faces du
 * premier écran des pages d'entrée publiques, sur mobile et sur ordinateur.
 * - Une face du premier écran qui ne serait pas préchargée arriverait après le premier rendu : en
 *   « optional », le texte garderait la police de secours ; en « swap », il en changerait sous les
 *   yeux (décalage).
 * - Une face préchargée hors du premier écran prendrait au premier rendu une bande passante dont le
 *   code a besoin (Lighthouse mobile, ADR-015 D8).
 */
const ENTRY_PAGES = ["/", "/login", "/register"];
const VIEWPORTS = [
  { width: 412, height: 823 },
  { width: 1440, height: 900 },
];

/** Le préfixe des fichiers de chaque famille : trois polices variables (ADR-054), un fichier latin
 * chacune, qui couvre toutes les graisses. */
const FILE_PREFIXES: Record<string, string> = {
  "Newsreader Variable": "newsreader",
  "Atkinson Hyperlegible Next Variable": "atkinson-hyperlegible-next",
  "Atkinson Hyperlegible Mono Variable": "atkinson-hyperlegible-mono",
};

/** Le fichier latin qui sert une famille, tel que nommé par Fontsource. */
function fontFile(family: string): string {
  const prefix = FILE_PREFIXES[family];
  if (prefix === undefined) {
    throw new Error(`Police inattendue au premier écran : ${family}.`);
  }
  return `${prefix}-latin-wght-normal`;
}

/** La famille de chaque texte visible dans le premier écran, sans défilement. */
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
        families.push(family.replaceAll('"', "").trim());
      }
    }
    return families;
  });
}

/** Les fichiers préchargés par index.html, sans le chemin ni l'empreinte du build. */
async function preloadedFiles(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator('link[rel="preload"][as="font"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  return hrefs.map((href) => {
    const name = href.split("/").at(-1) ?? "";
    // Vite ajoute « -<empreinte> » au build ; « vite preview » sert ces fichiers construits
    return name.replace(/-[\w-]{8}\.woff2$|\.woff2$/, "");
  });
}

test.describe("polices préchargées", () => {
  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockHome(page);
    }
  });

  test("exactement les faces du premier écran des pages publiques", async ({ page }) => {
    const needed = new Set<string>();
    let preloaded: string[] = [];
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      for (const path of ENTRY_PAGES) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        for (const family of await firstScreenFamilies(page)) {
          needed.add(fontFile(family));
        }
        preloaded = await preloadedFiles(page);
      }
    }

    expect([...preloaded].sort()).toEqual([...needed].sort());
  });
});
