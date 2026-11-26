import { ROLE_LABELS as ROLE_NAMES } from "@/features/auth/utils/roles";

/**
 * Le tableau de bord de chaque rôle (EXT-125 à EXT-127) : un compte voit celui de son rôle le plus
 * large. Un administrateur, qui a aussi tous les droits des autres, voit le pilotage de la
 * plateforme ; l'aperçu par rôle lui montre les autres.
 */
export type DashboardRole = "ADMIN" | "INSTRUCTOR" | "ANALYST" | "TRADER";

/** Du rôle le plus large au plus restreint. */
const PRECEDENCE: DashboardRole[] = ["ADMIN", "INSTRUCTOR", "ANALYST", "TRADER"];

/** Le nom de chaque rôle dans l'interface : le même partout (ADR-109 D9). */
export const ROLE_LABELS: Record<DashboardRole, string> = {
  ADMIN: ROLE_NAMES.ADMIN,
  INSTRUCTOR: ROLE_NAMES.INSTRUCTOR,
  ANALYST: ROLE_NAMES.ANALYST,
  TRADER: ROLE_NAMES.TRADER,
};

export function dashboardRoleOf(roles: readonly string[]): DashboardRole {
  return PRECEDENCE.find((role) => roles.includes(role)) ?? "TRADER";
}

/**
 * Le prénom pour « Bonjour, … » : le premier mot du pseudonyme, sans ce qui suit entre
 * parenthèses (« Admin (démo) » → « Admin »).
 */
export function firstNameOf(displayName: string): string {
  const withoutNote = displayName.replace(/\s*\(.*\)\s*$/, "").trim();
  return withoutNote.split(/\s+/)[0] ?? withoutNote;
}
