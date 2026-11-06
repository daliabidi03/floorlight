import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { formatRate } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";
import type {
  AllocationResponse,
  ProposalResponse,
  ProposedLineResponse,
} from "@/shared/lib/api/generated/ai-service";
import { DataTable } from "@/shared/ui/DataTable";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { gainText } from "../utils/recommendation-text";
import { ApplyRecommendationModal } from "./ApplyRecommendationModal";
import { RiskChangeExplanation } from "./RiskChangeExplanation";

const WEIGHT_DIGITS = 1;
const RISK_PARITY = "RISK_PARITY";
const ORDER_PERMISSION = "order:place";

function methodTerm(proposal: ProposalResponse): GlossaryCode {
  return proposal.allocation.method === RISK_PARITY ? "risk-parity" : "mean-variance";
}

/** Une proposition : son gain attendu, et ce qui change ligne par ligne, avec la raison. */
export function RecommendationProposalView({
  portfolioId,
  current,
  proposal,
}: {
  portfolioId: string;
  current: AllocationResponse;
  proposal: ProposalResponse;
}) {
  const { hasPermission } = useCurrentUser();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">
        <TermLabel label={proposal.allocation.label} code={methodTerm(proposal)} /> :{" "}
        {proposal.description}
      </p>
      <TakeawayLine>{gainText(current, proposal.allocation)}</TakeawayLine>
      <DataTable<ProposedLineResponse>
        caption={`Répartition proposée : ${proposal.allocation.label}`}
        rows={proposal.lines}
        getRowId={(line) => line.symbol}
        emptyState={null}
        hasCardsOnPhone
        columns={[
          {
            key: "symbol",
            header: "Ligne",
            render: (line) => (
              <span className="flex flex-col gap-0.5">
                <span className="font-medium text-text">{line.symbol}</span>
                <span className="text-xs text-text-muted">{line.sentence}</span>
              </span>
            ),
          },
          {
            key: "current",
            header: "Part actuelle",
            isNumeric: true,
            render: (line) => formatRate(line.currentWeight, WEIGHT_DIGITS),
          },
          {
            key: "target",
            header: "Part proposée",
            isNumeric: true,
            render: (line) => formatRate(line.targetWeight, WEIGHT_DIGITS),
          },
          {
            key: "risk",
            header: "Part du risque après",
            isNumeric: true,
            render: (line) => formatRate(line.targetRiskShare, WEIGHT_DIGITS),
          },
        ]}
      />
      <p className="text-sm text-text-muted">
        <TermLabel label="Part du risque" code="risk-share" /> : ce qu'une ligne apporte au risque
        du portefeuille.
      </p>
      <RiskChangeExplanation current={current} proposal={proposal} />
      {hasPermission(ORDER_PERMISSION) && (
        <div>
          <ApplyRecommendationModal portfolioId={portfolioId} proposal={proposal} />
        </div>
      )}
    </div>
  );
}
