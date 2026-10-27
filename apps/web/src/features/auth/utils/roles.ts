/** Libellés français des rôles (ADR-005 §4), pour l'affichage. */
export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrateur",
  INSTRUCTOR: "Formateur",
  ANALYST: "Analyste",
  TRADER: "Trader",
};

/** Rôles qu'un administrateur ne peut attribuer qu'à un collaborateur (CTX-01). */
export const COLLABORATOR_ONLY_ROLES = ["ADMIN", "INSTRUCTOR"];

export const ALL_ROLES = ["ADMIN", "INSTRUCTOR", "ANALYST", "TRADER"] as const;
export type RoleCode = (typeof ALL_ROLES)[number];
