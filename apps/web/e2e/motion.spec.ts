import { expect, test } from "@playwright/test";

import {
  pageLongTasks,
  renderingReport,
  sampleStyleFromClick,
  startMainThreadTrace,
  startRenderingWatch,
  stopMainThreadTrace,
} from "./rendering";
import { isAgainstRunningStack, mockGlossary } from "./session";

const ANIMATION_WINDOW_MS = 600;

/**
 * Système de mouvement dans un vrai navigateur (docs/02 §8 bis) : transitions de vue, préférence
 * « moins d'animations », et ni tâche longue ni décalage de mise en page pendant les animations.
 */
test.describe("système de mouvement", () => {
  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockGlossary(page);
    }
  });

  test("une navigation passe par une transition de vue du navigateur", async ({ page }) => {
    await page.addInitScript(() => {
      const original = document.startViewTransition.bind(document);
      (window as Window & { viewTransitions?: number }).viewTransitions = 0;
      document.startViewTransition = ((update?: unknown) => {
        const counter = window as Window & { viewTransitions?: number };
        counter.viewTransitions = (counter.viewTransitions ?? 0) + 1;
        return original(update as ViewTransitionUpdateCallback);
      }) as typeof document.startViewTransition;
    });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Voyez le risque avant d'acheter." }),
    ).toBeVisible();

    // Le design system n'est plus dans le pied de page : on y va depuis « À propos » (EXT-97)
    await page.getByRole("contentinfo").getByRole("link", { name: "À propos" }).click();
    await page.getByRole("link", { name: "Le design system de l'interface" }).click();

    await expect(page.getByRole("heading", { level: 1, name: /Design system/ })).toBeVisible();
    expect(
      await page.evaluate(() => (window as Window & { viewTransitions?: number }).viewTransitions),
    ).toBeGreaterThan(0);
  });

  test("sans préférence, un bloc apparaît en montant ; avec moins d'animations, rien ne bouge", async ({
    page,
  }) => {
    await page.goto("/design");
    await expect(page.getByRole("heading", { level: 2, name: "Mouvement" })).toBeVisible();
    const replay = page.getByRole("button", { name: "Rejouer les apparitions" });
    // Le bloc « Apparition » de la galerie Mouvement, relevé à partir du clic sur « Rejouer »
    const revealLabel = "Fondu et montée de 8 px";

    const moving = await sampleStyleFromClick(
      replay,
      revealLabel,
      "transform",
      ANIMATION_WINDOW_MS,
    );
    expect(moving).not.toContain("absent");
    expect(moving.some((transform) => transform !== "none")).toBe(true);

    await page.emulateMedia({ reducedMotion: "reduce" });
    // Le navigateur annonce le changement à l'image suivante : Motion doit l'avoir reçu avant le clic
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }),
    );
    const still = await sampleStyleFromClick(replay, revealLabel, "transform", ANIMATION_WINDOW_MS);
    expect(still).not.toContain("absent");
    expect(still.every((transform) => transform === "none")).toBe(true);
    // Le reflet des squelettes s'arrête aussi
    const skeleton = page.locator("[aria-busy='true'] [aria-hidden='true']").first();
    expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe(
      "none",
    );
  });

  test("pendant les animations : aucune tâche longue de plus de 50 ms, aucun décalage", async ({
    page,
  }) => {
    await page.goto("/design");
    await expect(page.getByRole("heading", { level: 2, name: "Mouvement" })).toBeVisible();
    // Le chargement de la page (glossaire des bulles, polices) n'est pas une animation
    await page.waitForLoadState("networkidle");
    await startRenderingWatch(page);
    const trace = await startMainThreadTrace(page);

    await page.getByRole("button", { name: "Rejouer les apparitions" }).click();
    await page.getByRole("button", { name: "Changer la valeur" }).click();
    await page.getByRole("button", { name: "Faire monter" }).click();
    await page.waitForTimeout(ANIMATION_WINDOW_MS);

    const tasks = await stopMainThreadTrace(trace);
    const report = await renderingReport(page);
    // Plus de 50 ms de processeur de la page (ADR-013 D11) ; les durées réelles accompagnent l'échec
    expect(pageLongTasks(tasks), `durées réelles ${JSON.stringify(report.longTasks)}`).toEqual([]);
    expect(report.layoutShift).toBe(0);
  });
});
