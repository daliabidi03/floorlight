import { Sparkles } from "lucide-react";
import { useState } from "react";

import { formatDate, formatPercent } from "@/shared/i18n/format";
import type { AgentRunResponse, DecisionResponse } from "@/shared/lib/api/generated/ai-service";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useReviewDecision } from "../hooks/useAgentRuns";
import { journalRows, type JournalView, reviewSummary } from "../utils/agent-text";
import { DecisionExplanation } from "./DecisionExplanation";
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
  const rows = journalRows(run.decisions, view);
  const [explainedDay, setExplainedDay] = useState<string | null>(null);
  const explained = run.decisions.find((decision) => decision.day === explainedDay) ?? rows[0];
  return (
    <Card
      isPanel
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
      {/* Le journal, puis l'explication de la décision choisie dans son propre cadre (EXT-236) :
          côte à côte à 1 440 px, la colonne « Pourquoi » passait à un mot par ligne */}
      <div className="flex flex-col gap-6">
        <div className="min-w-0">
          <DataTable<DecisionResponse>
            caption="Journal des décisions de l'agent"
            rows={rows}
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
                key: "explain",
                header: "Explication",
                render: (decision) => (
                  <Button
                    variant={decision.day === explained?.day ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={decision.day === explained?.day}
                    aria-label={`Expliquer la décision du ${formatDate(decision.day)}`}
                    icon={<Sparkles size={16} aria-hidden="true" />}
                    onClick={() => {
                      setExplainedDay(decision.day);
                    }}
                  />
                ),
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
          {summary !== null && <TakeawayLine>{summary}</TakeawayLine>}
        </div>
        <div className="min-w-0">
          {explained !== undefined && <DecisionExplanation run={run} decision={explained} />}
        </div>
      </div>
    </Card>
  );
}
