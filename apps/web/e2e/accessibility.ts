import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/** Règles WCAG 2.2 niveaux A et AA (NFR-02). */
export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Un fondu d'apparition dure moins de 5 s ; au-delà, c'est une animation d'ambiance. */
const SHORT_ANIMATION_MS = 5_000;
/** L'état stable se constate sur 0,6 s : trois relevés de suite, à 200 ms d'écart. */
const STABLE_CHECKS = 3;
const STABLE_CHECK_MS = 200;
const SETTLE_TIMEOUT_MS = 15_000;

/** Aucune animation courte du navigateur ni aucun fondu de Motion en cours, à cet instant. */
function isSettled(maxRevealMs: number): boolean {
  const animations = document.getAnimations().every((animation) => {
    const timing = animation.effect?.getComputedTiming();
    const isAmbient = timing?.iterations === Infinity || Number(timing?.endTime ?? 0) > maxRevealMs;
    const isPriceFlash =
      animation instanceof CSSAnimation && animation.animationName.startsWith("flash-");
    // Liée au défilement (ADR-116), une animation n'avance pas avec le temps : page immobile, elle l'est aussi
    const isScrollDriven = !(animation.timeline instanceof DocumentTimeline);
    return animation.playState !== "running" || isAmbient || isPriceFlash || isScrollDriven;
  });
  // Un fondu de Motion écrit l'opacité dans le style, image par image : getAnimations ne le voit pas
  const fades = [...document.querySelectorAll<HTMLElement>("[style*='opacity']")].every(
    (element) => {
      const opacity = Number(element.style.opacity);
      return element.style.opacity === "" || opacity === 0 || opacity === 1;
    },
  );
  return animations && fades;
}

/**
 * Attend l'état stable (docs/02 §8 bis) : le contraste se juge hors de tout fondu (une notification
 * qui arrive, un bloc qui apparaît, une démo qui enchaîne ses étapes), constaté sur 0,6 s. Les
 * boucles (bandeau des cotations, reflet des squelettes), les animations longues et le flash des
 * prix, qui repart à chaque cotation, continuent.
 */
export async function settleAnimations(page: Page): Promise<void> {
  let stable = 0;
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  while (stable < STABLE_CHECKS) {
    if (Date.now() > deadline) {
      throw new Error("Les animations courtes ne se sont pas arrêtées en 15 s");
    }
    stable = (await page.evaluate(isSettled, SHORT_ANIMATION_MS)) ? stable + 1 : 0;
    if (stable < STABLE_CHECKS) {
      await page.waitForTimeout(STABLE_CHECK_MS);
    }
  }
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
