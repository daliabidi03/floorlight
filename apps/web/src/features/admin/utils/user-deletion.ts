import type { AccountResponse } from "@/shared/lib/api/generated/core-api";

/**
 * La recopie confirme la suppression : l'adresse e-mail sans tenir compte des majuscules ni des
 * espaces autour, ou le pseudonyme exact si l'e-mail est déjà effacé. Même règle que le serveur
 * (ADR-044 D1), qui la vérifie à nouveau.
 */
export function isDeletionConfirmed(
  typed: string,
  user: Pick<AccountResponse, "email" | "displayName">,
): boolean {
  const candidate = typed.trim();
  if (user.email === null) {
    return candidate === user.displayName;
  }
  return candidate.toLowerCase() === user.email.trim().toLowerCase();
}
