import { useState } from "react";

import { formatDate, formatPercent } from "@/shared/i18n/format";
import type { AgentRunResponse, DecisionResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useReviewDecision } from "../hooks/useAgentRuns";
import { journalRows, type JournalView, reviewSummary } from "../utils/agent-text";
import { ReviewButtons } from "./ReviewButtons";

const PAGE_SIZE = 12;

const VIEWS: { value: JournalView; label: string }[] = [
  { value: "changes", label: "Changements de position" },
  { value: "all", label: "Toutes les séances" },
];

/**
 * Le journal des décisions (IA-AGT-04) : chaque séance de test, l'action, la confiance, ce qui l'a
 * portée, et l'avis de l'utilisateur. Le plus récent d'abord, changements de position seuls par
 * défaut : les autres séances restent à un clic.
 */
export function DecisionJournal({ run }: { run: AgentRunResponse }) {
  const review = useReviewDecision(run.id);
  const summary = reviewSummary(run.decisions);
  const [view, setView] = useState<JournalView>("changes");
  return (
    <Card
      title="Le journal de ses décisions"
      actions={
        <SegmentedControl
          label="Séances affichées"
          value={view}
          options={VIEWS}
          onChange={setView}
        />
      }
    >
      <DataTable<DecisionResponse>
        caption="Journal des décisions de l'agent"
        rows={journalRows(run.decisions, view)}
        getRowId={(decision) => decision.day}
        pageSize={PAGE_SIZE}
        hasCardsOnPhone
        csvFileName={`agent-${run.symbol}-${run.algorithm}-decisions.csv`}
        emptyState={
          <EmptyState
            title="Aucun changement de position"
            isCompact
            description="L'agent a gardé la même position sur toute la période."
          />
        }
        columns={[
          {
            key: "day",
            header: "Séance",
            sortValue: (decision) => decision.day,
            render: (decision) => (
              <span className="font-numeric whitespace-nowrap">{formatDate(decision.day)}</span>
            ),
          },
          {
            key: "action",
            header: "Décision",
            render: (decision) => (
              <span className={decision.action === "HOLD" ? "text-text-muted" : "font-medium"}>
                {decision.actionLabel}
              </span>
            ),
          },
          {
            key: "confidence",
            header: "Confiance",
            isNumeric: true,
            sortValue: (decision) => decision.confidence,
            render: (decision) => (
              <span className="font-numeric">
                {formatPercent(decision.confidence, 0).replace("+", "")}
              </span>
            ),
          },
          {
            key: "why",
            header: "Pourquoi",
            isSentence: true,
            render: (decision) => <span className="text-sm">{decision.why}</span>,
          },
          {
            key: "review",
            header: "Votre avis",
            render: (decision) => (
              <ReviewButtons
                decision={decision}
                onReview={(verdict) => {
                  review(decision.day, verdict);
                }}
              />
            ),
          },
        ]}
      />
      <p className="mt-3 text-sm text-text-muted">
        {run.explanationMethod} <InfoBubble code="agent-confidence" label="Confiance de l'agent" />
      </p>
      {summary !== null && <TakeawayLine>{summary}</TakeawayLine>}
    </Card>
  );
}
