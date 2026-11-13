import type { SessionState } from "@/shared/lib/api/generated/market-engine";

import { SessionStateBadge } from "./SessionStateBadge";

/**
 * L'état d'une place, ou l'aveu qu'il n'est pas connu : jamais « fermée » par défaut (EXT-24).
 * Le cadre pointillé suffit à le distinguer : plus d'icône « ? », qui semblait cliquable (EXT-92).
 */
export function PlaceStateMark({ state }: { state: SessionState | null }) {
  if (state !== null) {
    return <SessionStateBadge state={state} />;
  }
  return (
    <span className="inline-flex items-center rounded-field border border-dashed border-border px-2 py-0.5 text-xs font-medium whitespace-nowrap text-text-muted">
      Horaires non connus
    </span>
  );
}
