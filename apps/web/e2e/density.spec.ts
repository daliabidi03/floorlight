import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { ADMIN_ACCOUNT, isAgainstRunningStack, signIn } from "./session";

/**
 * Densité de l'application connectée (EXT-242, partie B) : sur la plateforme démarrée, chaque page
 * avec le rôle qui la voit, à quatre tailles d'écran. Pour chacune : la hauteur de l'habillage fixe
 * (bandeau, barre du haut, bande des cours), celle de l'en-tête de page, le haut de l'objet
 * principal (`data-primary`), les lignes de tableau visibles sans défiler, le nombre d'écrans, les
 * tailles de police et la hauteur des lignes, boutons et champs. Lancé à la demande :
 * `E2E_DENSITY=avant task test:e2e:stack -- e2e/density.spec.ts` (`E2E_DENSITY_OUTPUT` choisit
 * le JSONL, par défaut `docs/audit/ext242/mesure-<série>.jsonl`) ; captures à 1 366 × 768 et à
 * 390 px hors du dépôt (`test-results/densite/<série>/<largeur>/`).
 */
const SERIES = process.env.E2E_DENSITY;
const ONLY_PATHS = process.env.E2E_DENSITY_PATHS?.split(",");
const OUTPUT =
  process.env.E2E_DENSITY_OUTPUT ??
  fileURLToPath(
    new URL(`../../../docs/audit/ext242/mesure-${SERIES ?? "aucune"}.jsonl`, import.meta.url),
  );
const CAPTURES = fileURLToPath(
  new URL(`../test-results/densite/${SERIES ?? "aucune"}/`, import.meta.url),
);
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
];
// Captures avant et après côte à côte, à 1 366 × 768 et à 390 px (partie B, chaque PR) ; à
// 1 280 × 720 aussi, le projecteur de la soutenance, pour le jury (partie C)
const CAPTURE_WIDTHS = new Set([1366, 1280, 390]);
// Le temps qu'une page lise ses données et que les blocs différés arrivent
const SETTLE_MS = 2_500;
const ROLE_TIMEOUT_MS = 25 * 60_000;

/**
 * L'objet principal de chaque page : `[data-primary]` d'abord ; avant qu'il soit posé (mesure
 * « avant »), le premier élément qui joue ce rôle sur la page.
 */
const PRIMARY_FALLBACKS: Record<string, string> = {
  "/dashboard": "main [aria-label='Valeur du portefeuille'], main section",
  "/markets": "main [role='table'], main table",
  "/markets/AAPL": "main canvas",
  "/trade": "main form",
  "/portfolios": "main table, main [role='table']",
  "/transactions": "main table",
  "/strategies": "main form",
  "/ai-agent": "main form",
  "/my-analyses": "main table",
  "/structuring": "main table, main form",
  "/academy": "main article, main section",
  "/game-room": "main section",
  "/arena": "main [aria-label='Ma participation'], main article",
  "/stress-testing": "main form, main article",
  "/stress-testing/published": "main article, main table",
  "/actuarial": "main form, main table",
  "/academy/learners": "main table",
};
const DEFAULT_PRIMARY = "main table, main [role='table'], main form, main canvas";

const ROLES: { name: string; email: string; pages: string[] }[] = [
  {
    name: "trader",
    email: "trader@floorlight.test",
    pages: [
      "/dashboard",
      "/markets",
      "/markets/AAPL",
      "/trade",
      "/portfolios",
      "/transactions",
      "/strategies",
      "/ai-agent",
      "/my-analyses",
      "/structuring",
      "/academy",
      "/game-room",
      "/arena",
    ],
  },
  {
    name: "analyste",
    email: "analyste@floorlight.test",
    pages: ["/stress-testing", "/stress-testing/published", "/actuarial"],
  },
  { name: "formateur", email: "instructeur@floorlight.test", pages: ["/academy/learners"] },
  {
    name: "administrateur",
    email: "admin@floorlight.test",
    pages: [
      "/admin/users",
      "/admin/statistics",
      "/admin/supervision",
      "/admin/audit-log",
      "/admin/ai-models",
      "/admin/ai-data",
      "/admin/market-data",
      "/admin/simulation-settings",
      "/admin/market-scenarios",
      "/admin/results",
      "/admin/players",
      "/admin/announcements",
      "/admin/learning-content",
      "/admin/role-preview",
    ],
  },
];

interface Measure {
  chrome: number;
  headerHeight: number | null;
  headerBottom: number | null;
  primaryTop: number | null;
  rowsVisible: number;
  scrollHeight: number;
  screens: number;
  fonts: Record<string, number | null>;
  heights: Record<string, number | null>;
  cardPadding: number | null;
}

/** S'exécute dans la page : toutes les mesures, en pixels CSS, la page en haut. */
function measureInPage(fallback: string): Measure {
  const main = document.querySelector("main");
  const visible = (element: Element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none"
    );
  };
  const first = (selector: string) =>
    [...document.querySelectorAll(selector)].find((element) => visible(element)) ?? null;
  const fontOf = (selector: string) => {
    const element = first(selector);
    return element === null ? null : Number.parseFloat(getComputedStyle(element).fontSize);
  };
  const heightOf = (selector: string) => {
    const element = first(selector);
    return element === null ? null : Math.round(element.getBoundingClientRect().height);
  };
  const header = first("[data-page-header]");
  const primary = first("[data-primary]") ?? first(fallback);
  const rows = [
    ...document.querySelectorAll("main tbody tr, main [role='row']:not(:first-child)"),
  ].filter((row) => {
    const box = row.getBoundingClientRect();
    return visible(row) && box.top >= 0 && box.bottom <= window.innerHeight;
  });
  const numbers = [...document.querySelectorAll("main .font-numeric")].filter((element) => {
    const box = element.getBoundingClientRect();
    return visible(element) && box.top < window.innerHeight;
  });
  const card = first("main .rounded-card");
  return {
    chrome: Math.round(main?.getBoundingClientRect().top ?? 0),
    headerHeight: header === null ? null : Math.round(header.getBoundingClientRect().height),
    headerBottom: header === null ? null : Math.round(header.getBoundingClientRect().bottom),
    primaryTop: primary === null ? null : Math.round(primary.getBoundingClientRect().top),
    rowsVisible: rows.length,
    scrollHeight: document.documentElement.scrollHeight,
    screens: Math.round((document.documentElement.scrollHeight / window.innerHeight) * 10) / 10,
    fonts: {
      h1: fontOf("main h1"),
      h2: fontOf("main h2"),
      h3: fontOf("main h3"),
      text: fontOf("main p"),
      table: fontOf("main td, main [role='cell']"),
      keyFigure:
        numbers.length === 0
          ? null
          : Math.max(
              ...numbers.map((element) => Number.parseFloat(getComputedStyle(element).fontSize)),
            ),
    },
    heights: {
      row: heightOf("main tbody tr, main [role='row']:not(:first-child)"),
      button: heightOf("main button:not([aria-label])"),
      field: heightOf("main input:not([type='checkbox']):not([type='radio']), main select"),
    },
    cardPadding: card === null ? null : Number.parseFloat(getComputedStyle(card).paddingTop),
  };
}

async function measure(page: Page, role: string, path: string): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto(path);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await page.waitForTimeout(SETTLE_MS);
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    const values = await page.evaluate(measureInPage, PRIMARY_FALLBACKS[path] ?? DEFAULT_PRIMARY);
    appendFileSync(
      OUTPUT,
      `${JSON.stringify({ series: SERIES, role, path, width: size.width, height: size.height, ...values })}\n`,
    );
    if (CAPTURE_WIDTHS.has(size.width)) {
      await page.screenshot({
        path: `${CAPTURES}${String(size.width)}/${role}${path.replaceAll("/", "-")}.png`,
        animations: "disabled",
      });
    }
  }
}

test.describe("densité de l'application connectée (EXT-242)", () => {
  test.skip(
    !isAgainstRunningStack || SERIES === undefined,
    "À la demande : E2E_DENSITY=avant|apres, sur la plateforme démarrée.",
  );

  for (const role of ROLES) {
    const paths = role.pages.filter((path) => ONLY_PATHS?.includes(path) ?? true);
    if (paths.length === 0) continue;
    // L'administrateur passe dans son projet (@admin), comme les autres parcours qui l'utilisent
    const options = role.name === "administrateur" ? ADMIN_ACCOUNT : {};
    test(`pages vues par le rôle ${role.name}`, options, async ({ page }) => {
      test.setTimeout(ROLE_TIMEOUT_MS);
      for (const width of CAPTURE_WIDTHS) {
        mkdirSync(`${CAPTURES}${String(width)}/`, { recursive: true });
      }
      await signIn(page, role.email);
      try {
        for (const path of paths) {
          await measure(page, role.name, path);
        }
      } finally {
        const logout = await page.request.post("/api/v1/auth/logout");
        expect(logout.ok()).toBe(true);
      }
    });
  }
});
