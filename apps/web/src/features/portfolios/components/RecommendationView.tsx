import { useState } from "react";

import { formatDateTime } from "@/shared/i18n/format";
import type { PortfolioRecommendationResponse } from "@/shared/lib/api/generated/ai-service";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { returnModelText } from "../utils/recommendation-text";
import { RecommendationPastTable } from "./RecommendationPastTable";
import { RecommendationProposalView } from "./RecommendationProposalView";

/** Une recommandation : ses propositions, leur test sur le passé et ce qu'il faut en savoir. */
export function RecommendationView({
  recommendation,
}: {
  recommendation: PortfolioRecommendationResponse;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { proposals } = recommendation;
  const [method, setMethod] = useState(proposals[0]?.allocation.method ?? "");
  const proposal = proposals.find((item) => item.allocation.method === method) ?? proposals[0];
  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
        Calculée le {formatDateTime(recommendation.computedAt, timezone)}
        {recommendation.hasSyntheticDays && <DataBadge kind="synthetic" />}
      </p>
      {proposals.length > 1 && (
        <SegmentedControl
          label="Méthode de la proposition"
          value={method}
          options={proposals.map((item) => ({
            value: item.allocation.method,
            label: item.allocation.label,
          }))}
          onChange={setMethod}
        />
      )}
      {proposal !== undefined && (
        <RecommendationProposalView
          portfolioId={recommendation.portfolioId}
          current={recommendation.current}
          proposal={proposal}
        />
      )}
      {recommendation.pastResults.length > 0 && (
        <RecommendationPastTable
          results={recommendation.pastResults}
          sessions={recommendation.pastSessions}
        />
      )}
      {!recommendation.isValuationComplete && (
        <p className="text-sm text-text-muted">
          Un cours manque : une ligne compte pour son coût d'achat.
        </p>
      )}
      <p className="text-sm text-text-muted">{recommendation.methodNote}.</p>
      <p className="text-sm text-text-muted">{returnModelText(recommendation)}</p>
      <p role="note" className="text-sm font-medium text-warning-text">
        {recommendation.disclaimer}
      </p>
    </div>
  );
}
