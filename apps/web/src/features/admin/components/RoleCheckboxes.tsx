import {
  ALL_ROLES,
  COLLABORATOR_ONLY_ROLES,
  ROLE_LABELS,
  type RoleCode,
} from "@/features/auth/utils/roles";

interface RoleCheckboxesProps {
  legend: string;
  selected: RoleCode[];
  onChange: (roles: RoleCode[]) => void;
  /** Compte client : Administrateur et Formateur ne peuvent pas être cochés (CTX-01). */
  isClient: boolean;
}

/** Choix des rôles d'un compte ; la règle des rôles réservés est aussi vérifiée par le serveur. */
export function RoleCheckboxes({ legend, selected, onChange, isClient }: RoleCheckboxesProps) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-medium text-text">{legend}</legend>
      {ALL_ROLES.map((role) => {
        const isReserved = isClient && COLLABORATOR_ONLY_ROLES.includes(role);
        return (
          <label
            key={role}
            className="flex min-h-10 cursor-pointer items-center gap-2 text-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:text-text-muted"
          >
            <input
              type="checkbox"
              className="size-4 accent-[var(--accent)]"
              checked={selected.includes(role)}
              disabled={isReserved}
              onChange={(event) => {
                onChange(
                  event.target.checked
                    ? [...selected, role]
                    : selected.filter((current) => current !== role),
                );
              }}
            />
            {ROLE_LABELS[role]}
            {isReserved && <span className="text-xs">(réservé aux collaborateurs)</span>}
          </label>
        );
      })}
    </fieldset>
  );
}
