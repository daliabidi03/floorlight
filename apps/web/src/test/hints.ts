import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

/**
 * Le texte rangé derrière une bulle ⓘ (EXT-87) : ouvre la bulle « C'est quoi : <titre> » de la
 * zone et rend son contenu, espaces normalisés. La bulle se referme ensuite (Échap).
 */
export async function readHint(user: UserEvent, scope: HTMLElement, title: string) {
  await user.click(within(scope).getByRole("button", { name: `C'est quoi : ${title}` }));
  const bubble = await screen.findByRole("dialog");
  const text = bubble.textContent.replace(/\s+/g, " ").trim();
  await user.keyboard("{Escape}");
  return text;
}
