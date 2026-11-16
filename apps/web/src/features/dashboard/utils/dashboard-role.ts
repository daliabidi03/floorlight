/**
 * Le tableau de bord de chaque rôle (EXT-125 à EXT-127) : un compte voit celui de son rôle le plus
 * large. Un administrateur, qui a aussi tous les droits des autres, voit le pilotage de la
 * plateforme ; l'aperçu par rôle lui montre les autres.
 */
export type DashboardRole = "ADMIN" | "INSTRUCTOR" | "ANALYST" | "TRADER";

/** Du rôle le plus large au plus restreint. */
const PRECEDENCE: DashboardRole[] = ["ADMIN", "INSTRUCTOR", "ANALYST", "TRADER"];

/** Le nom de chaque rôle dans l'interface, en français simple. */
export const ROLE_LABELS: Record<DashboardRole, string> = {
  ADMIN: "Administrateur",
  INSTRUCTOR: "Formateur",
  ANALYST: "Analyste de risque",
  TRADER: "Apprenant",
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
