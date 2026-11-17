import { Link } from "react-router";

import { ROLE_LABELS } from "../utils/dashboard-role";

const PREVIEWED = ["TRADER", "INSTRUCTOR", "ANALYST"] as const;

/**
 * L'accès direct aux tableaux de bord des autres rôles (EXT-127) : l'aperçu en lecture seule, jamais
 * l'identité d'un compte. Chaque ouverture est inscrite au journal d'audit.
 */
export function RolePreviewLinks() {
  return (
    <nav
      aria-label="Tableaux de bord des autres rôles"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-text-muted"
    >
      <span>Voir le tableau de bord d'un autre rôle :</span>
      {PREVIEWED.map((role) => (
        <Link
          key={role}
          to={`/admin/role-preview?role=${role}`}
          className="text-text underline underline-offset-2"
        >
          {ROLE_LABELS[role]}
        </Link>
      ))}
    </nav>
  );
}
