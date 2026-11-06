import type { ReactNode } from "react";

import type { ContributionResponse } from "@/shared/lib/api/generated/risk-lab";
import { ChartCard } from "@/shared/ui/ChartCard";
import { DivergingBars } from "@/shared/ui/charts/DivergingBars";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressBankGap } from "../hooks/useStressExplanations";
import { contributionBars, pointsText } from "../utils/stress-questions";

interface BankGapCardProps {
  runId: string;
  question: string;
  first: string;
  second: string;
  /** Le choix des deux banques, quand la question le laisse ouvert. */
  children?: ReactNode;
}

/** Une question sur l'écart entre deux banques : la réponse, et les parts qui la justifient. */
export function BankGapCard({ runId, question, first, second, children }: BankGapCardProps) {
  const { gap, problem, retry } = useStressBankGap(runId, first, second);
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (gap === null) {
    return <Skeleton className="h-72 w-full" />;
  }
  const comparison = `${gap.secondName} par rapport à ${gap.firstName}`;
  return (
    <ChartCard
      title={question}
      actions={<DataBadge kind="simulated" />}
      subtitle={`${comparison}, en points de solvabilité : ${pointsText(gap.secondPoints)} contre ${pointsText(gap.firstPoints)}.`}
      takeaway={gap.answer}
      dataTable={
        <DataTable<ContributionResponse>
          caption={`Facteurs de l'écart : ${comparison}`}
          rows={gap.contributions}
          getRowId={(item) => item.code}
          emptyState={null}
          columns={[
            { key: "factor", header: "Facteur", render: (item) => item.label },
            {
              key: "points",
              header: "Effet",
              isNumeric: true,
              render: (item) => pointsText(item.points),
            },
          ]}
        />
      }
    >
      {children}
      <DivergingBars label={comparison} bars={contributionBars(gap.contributions)} />
    </ChartCard>
  );
}
