import { ROLE_LABELS, type DashboardRole } from "../utils/dashboard-role";

/** Le rôle du tableau de bord, en pilule discrète à côté du titre (EXT-125). */
export function RoleBadge({ role }: { role: DashboardRole }) {
  return (
    <span
      data-role-badge={role}
      className="inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted"
    >
      <span className="sr-only">Rôle : </span>
      {ROLE_LABELS[role]}
    </span>
  );
}
