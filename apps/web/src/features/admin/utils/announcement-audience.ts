/** Qui reçoit une annonce (FOR-07) : tous les comptes actifs, ou un rôle. */
export const AUDIENCE_LABELS = {
  ALL: "Tous les comptes actifs",
  TRADER: "Les apprenants",
  ANALYST: "Les analystes",
  INSTRUCTOR: "Les formateurs",
  ADMIN: "Les administrateurs",
} as const;

export type Audience = keyof typeof AUDIENCE_LABELS;

/** « TRADER » → « Les apprenants » ; un code inconnu reste tel quel. */
export function audienceLabelOf(audience: string): string {
  return audience in AUDIENCE_LABELS ? AUDIENCE_LABELS[audience as Audience] : audience;
}
