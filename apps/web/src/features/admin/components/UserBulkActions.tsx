import { useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import {
  type AccountResponse,
  BulkUserActionRequestAction,
  type BulkUserActionResponse,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";

import { useUserActions } from "../hooks/useUserActions";
import {
  BULK_ACTION_LABELS,
  bulkRefusals,
  bulkResultTitle,
  MAX_BULK_USERS,
  selectionText,
} from "../utils/bulk-actions";

interface UserBulkActionsProps {
  /** Comptes cochés, tels qu'affichés au moment de l'action. */
  selected: AccountResponse[];
  onClear: () => void;
}

interface LastResult {
  action: BulkUserActionRequestAction;
  result: BulkUserActionResponse;
  namesById: Map<string, string>;
}

/**
 * Barre des actions groupées (EXT-27, ADR-044 D4) : désactiver, réactiver, déverrouiller ou
 * déconnecter les comptes cochés. Le serveur traite chaque compte à part ; le résumé dit ce qui est
 * fait et, compte par compte, ce qui est refusé et pourquoi. La suppression ne se fait pas en lot.
 */
export function UserBulkActions({ selected, onClear }: UserBulkActionsProps) {
  const { applyBulkAction } = useUserActions();
  const [lastResult, setLastResult] = useState<LastResult | null>(null);
  const isTooMany = selected.length > MAX_BULK_USERS;

  function apply(action: BulkUserActionRequestAction) {
    const namesById = new Map(selected.map((user) => [user.id, user.displayName]));
    applyBulkAction.mutate(
      { data: { action, userIds: selected.map((user) => user.id) } },
      {
        onSuccess: (response) => {
          setLastResult({ action, result: response.data, namesById });
          onClear();
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {selected.length > 0 && (
        <div
          role="group"
          aria-label="Actions sur les comptes sélectionnés"
          className="flex flex-wrap items-center gap-2 rounded-card border border-accent bg-surface-2 px-3 py-2"
        >
          <span className="mr-2 text-sm font-medium" aria-live="polite">
            {selectionText(selected.length)}
          </span>
          {Object.values(BulkUserActionRequestAction).map((action) => (
            <Button
              key={action}
              variant="secondary"
              size="sm"
              disabled={isTooMany || applyBulkAction.isPending}
              onClick={() => {
                apply(action);
              }}
            >
              {BULK_ACTION_LABELS[action].button}
            </Button>
          ))}
          <Button variant="ghost" size="sm" onClick={onClear}>
            Tout décocher
          </Button>
          {isTooMany && (
            <p className="w-full text-sm text-warning-text">
              {MAX_BULK_USERS} comptes au plus par action : décochez-en ou filtrez la liste.
            </p>
          )}
        </div>
      )}
      {applyBulkAction.isError && <ProblemNotice problem={toProblem(applyBulkAction.error)} />}
      {lastResult !== null && (
        <Notice
          tone={lastResult.result.refusedCount === 0 ? "success" : "warning"}
          title={bulkResultTitle(lastResult.action, lastResult.result)}
        >
          {lastResult.result.refusedCount > 0 && (
            <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5">
              {bulkRefusals(lastResult.result, lastResult.namesById).map((refusal) => (
                <li key={refusal}>{refusal}</li>
              ))}
            </ul>
          )}
        </Notice>
      )}
    </div>
  );
}
