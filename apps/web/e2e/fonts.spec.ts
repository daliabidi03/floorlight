import { expect, type Page, test } from "@playwright/test";

import { mockHome } from "./interface-home";
import { isAgainstRunningStack } from "./session";

/**
 * Polices préchargées (index.html, src/styles/fonts.css, ADR-013 D9) : exactement les faces du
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

/** Graisses déclarées par famille (src/styles/fonts.css) ; la police variable les couvre toutes. */
const DECLARED_WEIGHTS: Record<string, number[] | "variable"> = {
  "Bricolage Grotesque Variable": "variable",
  "IBM Plex Sans": [400, 500, 600],
  "IBM Plex Mono": [400, 500],
};
const FILE_PREFIXES: Record<string, string> = {
  "Bricolage Grotesque Variable": "bricolage-grotesque",
  "IBM Plex Sans": "ibm-plex-sans",
  "IBM Plex Mono": "ibm-plex-mono",
};

/**
 * La graisse que le navigateur choisit parmi celles déclarées (CSS Fonts, correspondance des
 * graisses) : la même si elle existe ; entre 400 et 500, d'abord les plus grasses jusqu'à 500 ;
 * au-dessus de 500, d'abord les plus grasses ; en dessous de 400, d'abord les plus maigres.
 */
function matchedWeight(desired: number, declared: number[]): number {
  const heavier = declared.filter((weight) => weight > desired).sort((a, b) => a - b);
  const lighter = declared.filter((weight) => weight < desired).sort((a, b) => b - a);
  const order = declared.includes(desired)
    ? [desired]
    : desired >= 400 && desired <= 500
      ? [...heavier.filter((weight) => weight <= 500), ...lighter, ...heavier]
      : desired > 500
        ? [...heavier, ...lighter]
        : [...lighter, ...heavier];
  const [chosen] = order;
  if (chosen === undefined) {
    throw new Error(`Aucune graisse déclarée pour ${desired}.`);
  }
  return chosen;
}

/** Le fichier latin qui sert une face (famille, graisse), tel que nommé par Fontsource. */
function fontFile(family: string, weight: number): string {
  const declared = DECLARED_WEIGHTS[family];
  const prefix = FILE_PREFIXES[family];
  if (declared === undefined || prefix === undefined) {
    throw new Error(`Police inattendue au premier écran : ${family}.`);
  }
  return declared === "variable"
    ? `${prefix}-latin-wght-normal`
    : `${prefix}-latin-${matchedWeight(weight, declared)}-normal`;
}

/** Famille et graisse de chaque texte visible dans le premier écran, sans défilement. */
async function firstScreenFaces(page: Page): Promise<{ family: string; weight: number }[]> {
  return page.evaluate(() => {
    const faces: { family: string; weight: number }[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      const hasText = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
      );
      const rect = element.getBoundingClientRect();
      const isInFirstScreen = rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 0;
      if (hasText && isInFirstScreen) {
        const style = getComputedStyle(element);
        const [family = ""] = style.fontFamily.split(",");
        faces.push({ family: family.replaceAll('"', "").trim(), weight: Number(style.fontWeight) });
      }
    }
    return faces;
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
        for (const face of await firstScreenFaces(page)) {
          needed.add(fontFile(face.family, face.weight));
        }
        preloaded = await preloadedFiles(page);
      }
    }

    expect([...preloaded].sort()).toEqual([...needed].sort());
  });
});
