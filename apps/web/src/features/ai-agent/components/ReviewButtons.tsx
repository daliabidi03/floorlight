import { ThumbsDown, ThumbsUp } from "lucide-react";

import { formatDate } from "@/shared/i18n/format";
import type { DecisionResponse, ReviewVerdict } from "@/shared/lib/api/generated/ai-service";
import { Button } from "@/shared/ui/Button";

/** D'accord ou non avec une décision (IA-AGT-04) : l'avis ne change rien à ce que l'agent a fait. */
export function ReviewButtons({
  decision,
  onReview,
}: {
  decision: DecisionResponse;
  onReview: (verdict: ReviewVerdict) => void;
}) {
  return (
    <span className="inline-flex gap-1">
      <Button
        variant={decision.review === "AGREE" ? "secondary" : "ghost"}
        size="sm"
        aria-pressed={decision.review === "AGREE"}
        aria-label={`D'accord avec la décision du ${formatDate(decision.day)}`}
        icon={<ThumbsUp size={16} aria-hidden="true" />}
        onClick={() => {
          onReview("AGREE");
        }}
      />
      <Button
        variant={decision.review === "DISAGREE" ? "secondary" : "ghost"}
        size="sm"
        aria-pressed={decision.review === "DISAGREE"}
        aria-label={`Pas d'accord avec la décision du ${formatDate(decision.day)}`}
        icon={<ThumbsDown size={16} aria-hidden="true" />}
        onClick={() => {
          onReview("DISAGREE");
        }}
      />
    </span>
  );
}
