import { expect, type Page } from "@playwright/test";

/** Le temps qu'un ordre au marché soit traité et annoncé, sur la plateforme de la CI. */
const TOAST_TIMEOUT_MS = 30_000;

/** Choisit un instrument dans le ticket : quelques lettres, puis sa proposition. */
export async function chooseInstrument(page: Page, symbol: string): Promise<void> {
  await page.getByRole("combobox", { name: "Instrument" }).fill(symbol);
  await page.getByRole("option", { name: new RegExp(`^${symbol} · `) }).click();
}

/**
 * Passe un ordre au marché depuis l'écran Trader et rend le texte du message affiché (« Ordre
 * exécuté », ou « Ordre en attente » si la place est fermée).
 */
export async function marketOrder(
  page: Page,
  side: "Acheter" | "Vendre",
  symbol: string,
  quantity: string,
): Promise<string> {
  await page.goto(`/trade?symbol=${symbol}`);
  if (side === "Vendre") {
    await page.getByRole("radio", { name: "Vendre" }).click();
  }
  await page.getByLabel("Quantité", { exact: true }).fill(quantity);
  await expect(page.getByRole("region", { name: "Coût estimé" })).toContainText(
    /Prix estimé|L'ordre attendrait/,
  );
  await page.getByRole("button", { name: `${side} ${quantity} ${symbol}` }).click();
  const toast = page
    .getByRole("status")
    .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
    .last();
  // Lu en une fois : la notification peut se fermer entre une vérification et une lecture
  return (await toast.textContent({ timeout: TOAST_TIMEOUT_MS })) ?? "";
}
