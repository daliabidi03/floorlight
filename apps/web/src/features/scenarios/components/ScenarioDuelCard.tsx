import { Swords } from "lucide-react";

import {
  type CurrencyCode,
  formatDate,
  formatNumber,
  formatMoney,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";
import type {
  DuelStandingResponse,
  DuelTradeResponse,
  ScenarioDuelResponse,
} from "@/shared/lib/api/generated/ai-service";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useScenarioDuel } from "../hooks/useScenarioDuel";

function DuelResult({ duel }: { duel: ScenarioDuelResponse }) {
  const currency = duel.currency as CurrencyCode;
  return (
    <div className="flex flex-col gap-4">
      {duel.debrief.map((sentence) => (
        <p key={sentence} className="text-sm text-text">
          {sentence}
        </p>
      ))}
      <DataTable<DuelStandingResponse>
        caption="Classement du duel"
        rows={duel.standings}
        getRowId={(item) => item.name}
        emptyState={<EmptyState title="Aucun classement" description="Ce duel est vide." />}
        columns={[
          { key: "rank", header: "Rang", render: (item) => item.rank },
          { key: "name", header: "Joueur", render: (item) => item.name },
          {
            key: "return",
            header: "Rendement",
            isNumeric: true,
            render: (item) => formatPercent(item.totalReturn),
          },
          {
            key: "value",
            header: "Valeur finale",
            isNumeric: true,
            render: (item) => formatMoney(item.finalValue, currency),
          },
        ]}
      />
      <MoreDetails label="Ce que l'agent a fait">
        <DataTable<DuelTradeResponse>
          caption="Décisions de l'agent"
          rows={duel.trades}
          getRowId={(trade) => trade.day}
          emptyState={
            <EmptyState title="Aucun ordre" description="L'agent a gardé ses liquidités." />
          }
          columns={[
            { key: "day", header: "Séance", render: (trade) => formatDate(trade.day) },
            { key: "action", header: "Décision", render: (trade) => trade.action },
            {
              key: "confidence",
              header: "Assurance",
              isNumeric: true,
              render: (trade) => formatRate(trade.confidence, 0),
            },
            { key: "why", header: "Pourquoi", render: (trade) => trade.why },
          ]}
        />
      </MoreDetails>
      <MoreDetails label="Comment ce duel est joué">
        <p className="text-sm text-text-muted">
          {duel.method} Modèle {duel.algorithm}, {formatNumber(duel.trainingSteps, 0)} pas
          d'entraînement jusqu'au {formatDate(duel.trainLastDay)}, graine {duel.seed}.
        </p>
      </MoreDetails>
      <p className="text-sm text-text-muted">{duel.disclaimer}</p>
    </div>
  );
}

/** Le duel contre l'agent (EXT-02) : le même capital, la même crise, un classement. */
export function ScenarioDuelCard({ runId }: { runId: string }) {
  const { duel, isLoading, job, cancel, isCancelling, run, isStarting, problem } =
    useScenarioDuel(runId);
  return (
    <Card
      title="Duel contre l'agent IA"
      description="Il apprend sur les séances d'avant la crise, puis la joue avec le même capital que vous."
      headingLevel={3}
      actions={<DataBadge kind="replay" />}
    >
      <div className="flex flex-col gap-3">
        {isLoading && <Skeleton className="h-24 w-full" />}
        {duel !== null && <DuelResult duel={duel} />}
        {duel === null && !isLoading && job === null && (
          <div>
            <Button
              variant="secondary"
              icon={<Swords size={16} aria-hidden="true" />}
              onClick={run}
              disabled={isStarting}
            >
              Défier l'agent
            </Button>
          </div>
        )}
        {duel === null && job !== null && (
          <JobProgress
            title="Duel contre l'agent"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {problem !== null && (
          <Notice tone="error" title="Duel impossible">
            {problem}
          </Notice>
        )}
      </div>
    </Card>
  );
}
