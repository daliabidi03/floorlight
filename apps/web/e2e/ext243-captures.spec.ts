import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { ADMIN_ACCOUNT, isAgainstRunningStack, signIn } from "./session";

/**
 * Captures finales EXT-243 : les 31 pages vues par leur rôle, à 1 366 × 768 et 1 280 × 720, plus
 * le Command Center à 1 920 × 1 080 pour le rapport. À la demande, sur la plateforme démarrée :
 * `EXT243_CAPTURES=1 task test:e2e:stack -- e2e/ext243-captures.spec.ts`.
 * Les images vont dans `docs/audit/ext243/captures/<largeur>/` (JPEG) ; la capture 1 920 × 1 080
 * va dans `docs/rapport/captures/`.
 */
const ENABLED = process.env.EXT243_CAPTURES !== undefined;
const ONLY_PATHS = process.env.EXT243_CAPTURES_PATHS?.split(",");
const FOLDER =
  process.env.EXT243_CAPTURES_DIR ??
  fileURLToPath(new URL("../../../docs/audit/ext243/captures/", import.meta.url));
const REPORT_CAPTURES =
  process.env.EXT243_REPORT_CAPTURES_DIR ??
  fileURLToPath(new URL("../../../docs/rapport/captures/", import.meta.url));
const CAPTURE_TIMEOUT_MS = 20 * 60_000;
const SETTLE_MS = 1_500;
const SIZES = [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
];
const ROLES: { name: string; email: string; pages: string[] }[] = [
  {
    name: "apprenant",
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
    pages: ["/dashboard", "/stress-testing", "/stress-testing/published", "/actuarial"],
  },
  {
    name: "formateur",
    email: "instructeur@floorlight.test",
    pages: ["/dashboard", "/academy/learners"],
  },
  {
    name: "administrateur",
    email: "admin@floorlight.test",
    pages: [
      "/dashboard",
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

function fileName(role: string, path: string): string {
  const slug = path === "/" ? "accueil" : path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `${role}-${slug || "page"}`;
}

async function capture(page: Page, path: string, file: string): Promise<void> {
  await page.goto(path);
  await expect(page).toHaveURL((url) => url.pathname === path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Accès non autorisé" })).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({
    path: file,
    type: "jpeg",
    quality: 82,
    animations: "disabled",
  });
}

async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Mon compte/ }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
}

test.describe("captures finales EXT-243", () => {
  test.skip(
    !isAgainstRunningStack || !ENABLED,
    "À la demande : EXT243_CAPTURES=1 sur la plateforme démarrée.",
  );
  test.use({ viewport: { width: 1366, height: 768 } });

  for (const role of ROLES) {
    const paths = role.pages.filter((path) => ONLY_PATHS?.includes(path) ?? true);
    if (paths.length === 0) continue;
    const options = role.name === "administrateur" ? ADMIN_ACCOUNT : {};
    test(`pages et tableau de bord du rôle ${role.name}`, options, async ({ page }) => {
      test.setTimeout(CAPTURE_TIMEOUT_MS);
      await signIn(page, role.email);
      try {
        for (const size of SIZES) {
          const folder = join(FOLDER, String(size.width));
          await mkdir(folder, { recursive: true });
          await page.setViewportSize(size);
          for (const path of paths) {
            await capture(page, path, join(folder, `${fileName(role.name, path)}.jpg`));
          }
        }
      } finally {
        await signOut(page);
      }
    });
  }

  test("Command Center à 1 920 × 1 080", async ({ page }) => {
    test.skip(ONLY_PATHS !== undefined && !ONLY_PATHS.includes("/dashboard"));
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await mkdir(REPORT_CAPTURES, { recursive: true });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await signIn(page, "trader@floorlight.test");
    try {
      await capture(page, "/dashboard", join(REPORT_CAPTURES, "20-command-center-1920x1080.jpg"));
    } finally {
      await signOut(page);
    }
  });
});
