import type {
  BulkUserActionRequestAction,
  BulkUserActionResponse,
} from "@/shared/lib/api/generated/core-api";

/** Libellé du bouton, et participe passé du résumé : « 3 comptes désactivés ». */
export const BULK_ACTION_LABELS: Record<
  BulkUserActionRequestAction,
  { button: string; one: string; other: string }
> = {
  DISABLE: { button: "Désactiver", one: "désactivé", other: "désactivés" },
  ENABLE: { button: "Réactiver", one: "réactivé", other: "réactivés" },
  UNLOCK: { button: "Déverrouiller", one: "déverrouillé", other: "déverrouillés" },
  REVOKE_SESSIONS: { button: "Déconnecter partout", one: "déconnecté", other: "déconnectés" },
};

/** Le serveur traite 100 comptes au plus par action groupée (ADR-044 D4). */
export const MAX_BULK_USERS = 100;

function accounts(count: number): string {
  return `${String(count)} ${count > 1 ? "comptes" : "compte"}`;
}

/** « 2 comptes sélectionnés » pour la barre d'actions. */
export function selectionText(count: number): string {
  return `${accounts(count)} ${count > 1 ? "sélectionnés" : "sélectionné"}`;
}

/** Résumé d'une action groupée : « 2 comptes désactivés, 1 refusé ». */
export function bulkResultTitle(
  action: BulkUserActionRequestAction,
  result: Pick<BulkUserActionResponse, "doneCount" | "refusedCount">,
): string {
  const labels = BULK_ACTION_LABELS[action];
  const done = `${accounts(result.doneCount)} ${result.doneCount > 1 ? labels.other : labels.one}`;
  if (result.refusedCount === 0) {
    return done;
  }
  return `${done}, ${String(result.refusedCount)} ${result.refusedCount > 1 ? "refusés" : "refusé"}`;
}

/** Chaque refus, avec le nom du compte connu au moment de l'action et la raison du serveur. */
export function bulkRefusals(
  result: Pick<BulkUserActionResponse, "outcomes">,
  namesById: ReadonlyMap<string, string>,
): string[] {
  return result.outcomes
    .filter((outcome) => !outcome.isDone)
    .map(
      (outcome) =>
        `${namesById.get(outcome.userId) ?? "Compte inconnu"} : ${outcome.message ?? "refusé"}`,
    );
}
