import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { useSavedBacktests } from "@/features/my-analyses/hooks/useSavedBacktests";

/** Rouvre le dernier test du compte en un clic ; rien tant qu'il n'y en a pas (EXT-250). */
export function LastBacktestLink() {
  const { backtests } = useSavedBacktests(true);
  const last = backtests?.[0];
  if (last === undefined) {
    return null;
  }
  return (
    <Link
      to={`/strategies?backtest=${last.id}`}
      className="inline-flex items-center gap-2 self-start rounded-field border border-border bg-surface-1 px-4 py-2 text-sm font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      Revoir mon dernier test
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
