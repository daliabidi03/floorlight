/**
 * Libellés français des rôles (ADR-005 §4), un seul nom par rôle partout (ADR-109 D9). Le rôle
 * TRADER s'appelle « Apprenant » : « Trader » est le nom de la page des ordres.
 */
export const ROLE_NAMES = {
  ADMIN: "Administrateur",
  INSTRUCTOR: "Formateur",
  ANALYST: "Analyste",
  TRADER: "Apprenant",
} as const;

/** Les mêmes noms, lus pour un code venu du serveur (un code inconnu n'a pas de nom). */
export const ROLE_LABELS: Record<string, string> = ROLE_NAMES;

/** Rôles qu'un administrateur ne peut attribuer qu'à un collaborateur (CTX-01). */
export const COLLABORATOR_ONLY_ROLES = ["ADMIN", "INSTRUCTOR"];

export const ALL_ROLES = ["ADMIN", "INSTRUCTOR", "ANALYST", "TRADER"] as const;
export type RoleCode = (typeof ALL_ROLES)[number];
