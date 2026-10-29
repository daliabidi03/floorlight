import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/** Règles WCAG 2.2 niveaux A et AA (NFR-02). */
export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Attend la fin des animations finies (docs/02 §8 bis) : le contraste se juge sur l'état stable, pas
 * au milieu d'un fondu (une notification qui arrive, un bloc qui apparaît). Les boucles (bandeau des
 * cotations, reflet des squelettes) et le flash des prix, qui repart à chaque cotation, continuent.
 */
export async function settleAnimations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => {
      const isEndless = animation.effect?.getComputedTiming().iterations === Infinity;
      const isPriceFlash =
        animation instanceof CSSAnimation && animation.animationName.startsWith("flash-");
      return animation.playState !== "running" || isEndless || isPriceFlash;
    }),
  );
}

/**
 * Attend que chaque compteur animé (AnimatedNumber, animé par Motion et non par le navigateur)
 * affiche sa valeur finale, celle que lisent les lecteurs d'écran.
 */
export async function settleCounters(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("[data-animated-number]")).every((counter) => {
      const [shown, exact] = Array.from(counter.children);
      return shown?.textContent === exact?.textContent;
    }),
  );
}

/** Analyse axe-core (WCAG 2.2 AA) de la page, une fois ses animations finies. */
export async function analyzeAccessibility(page: Page) {
  await settleAnimations(page);
  return new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
}
