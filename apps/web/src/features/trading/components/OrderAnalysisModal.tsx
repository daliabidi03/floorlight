import { LineChart as ChartIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import type {
  OrderAnalysisResponse,
  OrderResponse,
  RiskSnapshotResponse,
} from "@/shared/lib/api/generated/core-api";
import {
  type CurrencyCode,
  formatDateTime,
  formatMoney,
  formatPercent,
  formatPlainNumber,
  formatRate,
} from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";
import { formatPrice } from "@/features/markets/utils/price-format";

import { useOrderAnalysis } from "../hooks/useOrderAnalysis";
import { type CostTotals, costTotals } from "../utils/order-analysis";
import { ORDER_TYPE_LABELS, SIDE_LABELS, STATUS_LABELS } from "../utils/labels";
import { OrderTradesChart } from "./OrderTradesChart";

function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-text">{title}</h3>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="text-sm text-text">{children}</dd>
    </div>
  );
}

function money(value: number | string, currency: string): string {
  return formatMoney(value, currency as CurrencyCode);
}

/** « 30,0 % → 45,0 % » ; un tiret quand la mesure manque. */
function change(before: string | null, after: string | null): string {
  const write = (value: string | null) => (value === null ? "—" : formatRate(value, 1));
  return `${write(before)} → ${write(after)}`;
}

function ResultText({ analysis, currency }: { analysis: OrderAnalysisResponse; currency: string }) {
  const { result } = analysis;
  if (result.kind === "NONE" || result.grossAmount === null || result.netAmount === null) {
    return (
      <p className="text-sm text-text-muted">
        Rien n'est encore exécuté : pas de résultat à mesurer.
      </p>
    );
  }
  const isRealized = result.kind === "REALIZED";
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Fact label={isRealized ? "Réalisé, avant frais" : "Latent au dernier prix, avant frais"}>
        <span className="font-numeric">
          {money(result.grossAmount, currency)}
          {result.ratio !== null && ` (${formatPercent(result.ratio, 2)})`}
        </span>
      </Fact>
      <Fact label="Après les frais">
        <span className="font-numeric">{money(result.netAmount, currency)}</span>
      </Fact>
      <Fact label={isRealized ? "Entrée moyenne de la position" : "Prix d'achat moyen"}>
        <span className="font-numeric">{formatPlainNumber(result.entryPrice, 4)}</span>
      </Fact>
      <Fact label={isRealized ? "Sortie moyenne" : "Dernier prix"}>
        <span className="font-numeric">
          {result.exitPrice === null ? "—" : formatPlainNumber(result.exitPrice, 4)}
        </span>
      </Fact>
    </dl>
  );
}

function CostFacts({ totals, currency }: { totals: CostTotals; currency: string }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Fact label={<TermLabel label="Fourchette" code="bid-ask-spread" />}>
        <span className="font-numeric">{money(totals.spread, currency)}</span>
      </Fact>
      <Fact label={<TermLabel label="Glissement" code="slippage" />}>
        <span className="font-numeric">{money(totals.impact, currency)}</span>
      </Fact>
      <Fact label={<TermLabel label="Frais" code="brokerage-fee" />}>
        <span className="font-numeric">{money(totals.commission, currency)}</span>
      </Fact>
      <Fact label="Total des coûts">
        <span className="font-numeric">
          {money(totals.total, currency)} ({formatRate(totals.share, 2)} du montant)
        </span>
      </Fact>
    </dl>
  );
}

function RiskFacts({ snapshot }: { snapshot: RiskSnapshotResponse | undefined }) {
  if (snapshot === undefined) {
    return (
      <p className="text-sm text-text-muted">
        Pas de mesure du risque pour cet ordre : elle est prise à chaque exécution, et seules les
        plus récentes sont gardées à l'écran.
      </p>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Fact label={<TermLabel label="Part de la position" code="position-weight" />}>
        <span className="font-numeric">
          {change(snapshot.weight.before, snapshot.weight.after)}
        </span>
      </Fact>
      <Fact label={<TermLabel label="Exposition" code="market-exposure" />}>
        <span className="font-numeric">
          {change(snapshot.exposure.before, snapshot.exposure.after)}
        </span>
      </Fact>
      <Fact label={<TermLabel label="VaR 95 % à 1 jour" code="value-at-risk" />}>
        <span className="font-numeric">
          {change(snapshot.varRatio.before, snapshot.varRatio.after)}
        </span>
      </Fact>
      <Fact label={<TermLabel label="Diversification" code="diversification-score" />}>
        <span className="font-numeric">
          {snapshot.diversification.before ?? "—"} → {snapshot.diversification.after ?? "—"}
        </span>
      </Fact>
    </dl>
  );
}

/**
 * La fenêtre d'analyse d'un ordre (EXT-76) : sa raison, son moment, son prix, ses coûts, son
 * résultat, le cours avec ses entrées et sorties, et le risque mesuré à son exécution.
 */
export function OrderAnalysisModal({
  order,
  tickSize,
}: {
  order: OrderResponse;
  tickSize: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const timezone = usePreferencesStore((state) => state.timezone);
  const { analysis, executions, snapshots, isLoading, problem, retry } = useOrderAnalysis(
    order.id,
    order.portfolioId,
    isOpen,
  );
  const title = `${SIDE_LABELS[order.side]} de ${formatPlainNumber(order.quantity, 8)} ${order.symbol}`;
  const totals = executions === null ? null : costTotals(executions);
  const currency = analysis?.currency ?? executions?.[0]?.currency ?? "";
  const firstExecution = executions?.[0];
  const snapshot = snapshots.find((item) => item.executionId === firstExecution?.id);
  return (
    <Modal
      open={isOpen}
      onOpenChange={setIsOpen}
      isWide
      title={`Analyse : ${title}`}
      description="Simulation éducative, en argent virtuel."
      trigger={
        <Button
          variant="ghost"
          size="sm"
          icon={<ChartIcon size={16} aria-hidden="true" />}
          aria-label={`Analyser l'ordre : ${title}`}
          // Un bouton-icône dans la ligne de 36 px ; son nom dit l'action et l'ordre (EXT-242)
        >
          <span className="sr-only">Analyser</span>
        </Button>
      }
    >
      {isLoading && <Skeleton className="h-96 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {analysis !== null && executions !== null && (
        <div className="flex flex-col gap-6">
          <Section title={<TermLabel label="Pourquoi cet ordre" code="order-reason" />}>
            {analysis.reason === null ? (
              <p className="text-sm text-text-muted">
                Aucune raison écrite. La prochaine fois, notez-la dans le ticket : on juge mieux une
                décision à ses raisons qu'à son seul résultat.
              </p>
            ) : (
              <p className="text-sm text-text">
                « {analysis.reason} »{" "}
                <span className="text-text-muted">
                  ({analysis.isReasonWritten ? "raison écrite" : "la règle qui a passé l'ordre"})
                </span>
              </p>
            )}
          </Section>
          <Section title="Le moment et le prix">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label="Passé le">{formatDateTime(order.createdAt, timezone)}</Fact>
              <Fact label="Exécuté le">
                {firstExecution === undefined
                  ? STATUS_LABELS[order.status]
                  : formatDateTime(firstExecution.executedAt, timezone)}
                {executions.length > 1 && ` (en ${String(executions.length)} fois)`}
              </Fact>
              <Fact label="Type">
                {ORDER_TYPE_LABELS[order.orderType]}
                {order.limitPrice !== null && `, limite ${formatPrice(order.limitPrice, tickSize)}`}
                {order.stopPrice !== null && `, seuil ${formatPrice(order.stopPrice, tickSize)}`}
              </Fact>
              <Fact label={<TermLabel label="Prix obtenu" code="estimated-price" />}>
                {totals === null ? (
                  "—"
                ) : (
                  <span className="font-numeric">
                    {formatPlainNumber(totals.averagePrice, 4)} pour un dernier prix de{" "}
                    {formatPlainNumber(totals.referencePrice, 4)} (
                    {formatPercent(totals.averagePrice / totals.referencePrice - 1, 2)})
                  </span>
                )}
              </Fact>
            </dl>
          </Section>
          {totals !== null && (
            <Section title="Ce qu'il a coûté">
              <CostFacts totals={totals} currency={currency} />
            </Section>
          )}
          <Section title={<TermLabel label="Son résultat" code="order-result" />}>
            <ResultText analysis={analysis} currency={currency} />
          </Section>
          {analysis.trades.length > 0 && (
            <Section title="Le cours, l'entrée et la sortie">
              <OrderTradesChart
                symbol={order.symbol}
                orderId={order.id}
                trades={analysis.trades}
                tickSize={tickSize}
              />
            </Section>
          )}
          <Section title="Le risque au moment de l'ordre (avant → après)">
            <RiskFacts snapshot={snapshot} />
          </Section>
        </div>
      )}
    </Modal>
  );
}
