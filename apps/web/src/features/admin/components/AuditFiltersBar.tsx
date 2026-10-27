import { useState } from "react";

import type {
  AuditActionResponse,
  SearchAuditLogsAction,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { type AuditFilters, NO_AUDIT_FILTERS } from "../hooks/useAuditLog";

interface AuditFiltersBarProps {
  actions: AuditActionResponse[];
  onApply: (filters: AuditFilters) => void;
}

/** Filtres du journal : action, période (dates UTC), identifiant de la cible. */
export function AuditFiltersBar({ actions, onApply }: AuditFiltersBarProps) {
  const [draft, setDraft] = useState<AuditFilters>(NO_AUDIT_FILTERS);
  return (
    <form
      role="search"
      aria-label="Filtrer le journal d'audit"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
      className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr_2fr_auto] md:items-end"
    >
      <SelectField
        label="Action"
        value={draft.action}
        onChange={(event) => {
          setDraft({ ...draft, action: event.target.value as SearchAuditLogsAction | "" });
        }}
        options={[
          { value: "", label: "Toutes les actions" },
          ...actions.map((action) => ({ value: action.code, label: action.label })),
        ]}
      />
      <TextField
        label="Du"
        type="date"
        value={draft.from}
        onChange={(event) => {
          setDraft({ ...draft, from: event.target.value });
        }}
      />
      <TextField
        label="Au"
        type="date"
        value={draft.to}
        onChange={(event) => {
          setDraft({ ...draft, to: event.target.value });
        }}
      />
      <TextField
        label="Cible (identifiant)"
        value={draft.targetId}
        onChange={(event) => {
          setDraft({ ...draft, targetId: event.target.value });
        }}
      />
      <Button type="submit" variant="secondary">
        Filtrer
      </Button>
    </form>
  );
}
