import { useState } from "react";

import { ALL_ROLES, ROLE_LABELS } from "@/features/auth/utils/roles";
import type {
  SearchUsersAccountType,
  SearchUsersRole,
  SearchUsersStatus,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { NO_USER_FILTERS, type UserFilters } from "../hooks/useUserDirectory";
import { ACCOUNT_TYPE_LABELS, STATUS_LABELS } from "./accountLabels";

const ANY = { value: "", label: "Tous" };

/** Filtres de la liste des comptes : texte (pseudonyme, ou e-mail exact), type, rôle, statut. */
export function UserFiltersBar({ onApply }: { onApply: (filters: UserFilters) => void }) {
  const [draft, setDraft] = useState<UserFilters>(NO_USER_FILTERS);
  return (
    <form
      role="search"
      aria-label="Filtrer les comptes"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
      className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end"
    >
      <TextField
        label="Rechercher"
        hint="Partie du pseudonyme, ou adresse e-mail complète (les e-mails sont chiffrés)."
        value={draft.query}
        onChange={(event) => {
          setDraft({ ...draft, query: event.target.value });
        }}
      />
      <SelectField
        label="Type"
        value={draft.accountType}
        onChange={(event) => {
          setDraft({ ...draft, accountType: event.target.value as SearchUsersAccountType | "" });
        }}
        options={[
          ANY,
          ...Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => ({ value, label })),
        ]}
      />
      <SelectField
        label="Rôle"
        value={draft.role}
        onChange={(event) => {
          setDraft({ ...draft, role: event.target.value as SearchUsersRole | "" });
        }}
        options={[
          ANY,
          ...ALL_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] ?? role })),
        ]}
      />
      <SelectField
        label="Statut"
        value={draft.status}
        onChange={(event) => {
          setDraft({ ...draft, status: event.target.value as SearchUsersStatus | "" });
        }}
        options={[
          ANY,
          ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
        ]}
      />
      <Button type="submit" variant="secondary">
        Filtrer
      </Button>
    </form>
  );
}
