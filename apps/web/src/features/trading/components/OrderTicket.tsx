import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { LivePrice } from "@/features/markets/components/LivePrice";
import { SessionStateBadge } from "@/features/markets/components/SessionStateBadge";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPlainNumber } from "@/shared/i18n/format";
import type {
  OrderPreviewResponse,
  OrderResponse,
  PortfolioResponse,
  PositionResponse,
} from "@/shared/lib/api/generated/core-api";
import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TermLabel } from "@/shared/ui/TermLabel";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useOrderPreview, usePlaceOrderAction } from "../hooks/useOrders";
import { usePreTradeCheck } from "../hooks/usePreTradeCheck";
import {
  ORDER_TYPE_GLOSSARY_CODES,
  ORDER_TYPE_LABELS,
  SIDE_LABELS,
  TIME_IN_FORCE_GLOSSARY_CODES,
  TIME_IN_FORCE_LABELS,
  needsLimit,
  needsStop,
} from "../utils/labels";
import {
  type OrderValues,
  orderProblems,
  orderSchema,
  riskRequest,
  toRequest,
} from "../utils/order-form";
import { OrderEstimate } from "./OrderEstimate";
import { ProtectionFields } from "./ProtectionFields";
import { RiskLight } from "./RiskLight";

/** Attente après la dernière frappe avant d'estimer l'ordre : pas un appel par touche. */
const PREVIEW_DELAY_MS = 400;

interface Estimate {
  request: string;
  preview: OrderPreviewResponse | null;
  problem: ProblemDetails | null;
}

interface OrderTicketProps {
  portfolios: PortfolioResponse[];
  instruments: InstrumentSummary[];
  /** Positions ouvertes du portefeuille choisi, pour dire ce que l'on peut vendre. */
  positions: PositionResponse[];
  defaults: Pick<OrderValues, "portfolioId" | "symbol" | "side">;
  onPortfolioChange: (portfolioId: string) => void;
}

/** Message du résultat : exécuté, en partie, en attente ou refusé. */
function announce(
  order: OrderResponse,
  notify: ReturnType<typeof useToastStore.getState>["notify"],
) {
  const what = `${SIDE_LABELS[order.side]} de ${formatPlainNumber(order.quantity, 8)} ${order.symbol}`;
  switch (order.status) {
    case "FILLED":
      notify({
        tone: "success",
        title: "Ordre exécuté",
        description: `${what} au prix moyen de ${formatPlainNumber(order.averageFillPrice ?? "0", 10)}.`,
      });
      return;
    case "PARTIALLY_FILLED":
      notify({
        tone: "success",
        title: "Ordre exécuté en partie",
        description: `${formatPlainNumber(order.filledQuantity, 8)} sur ${formatPlainNumber(order.quantity, 8)} ; le reste attend la suite du marché.`,
      });
      return;
    case "REJECTED":
      notify({ tone: "error", title: "Ordre refusé", description: order.statusDetail ?? what });
      return;
    default:
      notify({ tone: "info", title: "Ordre en attente", description: order.statusDetail ?? what });
  }
}

/**
 * Ticket d'ordre (TRD-01) : portefeuille, instrument, sens, type, quantité, cours et validité ;
 * le coût estimé se met à jour pendant la saisie. Chaque envoi porte une clé unique : envoyé deux
 * fois (double clic, réseau coupé), il ne crée qu'un ordre (SEC-04).
 */
export function OrderTicket({
  portfolios,
  instruments,
  positions,
  defaults,
  onPortfolioChange,
}: OrderTicketProps) {
  const notify = useToastStore((state) => state.notify);
  const place = usePlaceOrderAction();
  const { mutate: requestPreview, isPending: isEstimating } = useOrderPreview();
  const { markets } = useMarketStatuses();
  // Estimation rangée avec la requête qu'elle concerne : une estimation périmée n'est jamais montrée
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  // Clé d'envoi : gardée pour un nouvel essai du même ordre, renouvelée dès qu'il change
  const [submission, setSubmission] = useState<{ request: string; key: string } | null>(null);
  const form = useForm<OrderValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      ...defaults,
      orderType: "MARKET",
      quantity: "",
      limitPrice: "",
      stopPrice: "",
      timeInForce: "DAY",
      stopLossPrice: "",
      takeProfitPrice: "",
      trailingPercent: "",
    },
  });
  const values = useWatch({ control: form.control }) as OrderValues;
  const instrument = instruments.find((item) => item.symbol === values.symbol);
  const market = markets.find((item) => item.code === instrument?.marketCode);
  const { quotes } = useLiveQuotes(instrument === undefined ? [] : [instrument.symbol]);
  const live = instrument === undefined ? undefined : quotes[instrument.symbol];
  const held = positions.find((position) => position.symbol === values.symbol)?.quantity ?? "0";
  const portfolio = portfolios.find((item) => item.id === values.portfolioId);
  const problems = instrument === undefined ? {} : orderProblems(values, instrument);
  const isComplete =
    instrument !== undefined && portfolio !== undefined && Object.keys(problems).length === 0;
  const requestText = isComplete ? JSON.stringify(toRequest(values)) : "";
  const currentEstimate = estimate?.request === requestText ? estimate : null;
  const risk = usePreTradeCheck(isComplete ? riskRequest(values) : null);

  useEffect(() => {
    if (requestText === "") {
      return undefined;
    }
    const timer = setTimeout(() => {
      requestPreview(
        { data: JSON.parse(requestText) as ReturnType<typeof toRequest> },
        {
          onSuccess: (response) => {
            setEstimate({ request: requestText, preview: response.data, problem: null });
          },
          onError: (error) => {
            setEstimate({ request: requestText, preview: null, problem: toProblem(error) });
          },
        },
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [requestText, requestPreview]);

  const submit = form.handleSubmit((submitted) => {
    if (instrument === undefined) {
      return;
    }
    const fieldProblems = orderProblems(submitted, instrument);
    for (const [field, message] of Object.entries(fieldProblems)) {
      form.setError(field as keyof OrderValues, { message });
    }
    if (Object.keys(fieldProblems).length > 0) {
      return;
    }
    const request = toRequest(submitted);
    const text = JSON.stringify(request);
    const key = submission?.request === text ? submission.key : crypto.randomUUID();
    setSubmission({ request: text, key });
    place.mutate(
      { data: request, headers: { "Idempotency-Key": key } },
      {
        onSuccess: ({ data: order }) => {
          setSubmission(null);
          announce(order, notify);
        },
      },
    );
  });

  const tradable = instruments.filter((item) => item.isTradable);
  return (
    <Card
      title="Quel ordre voulez-vous passer ?"
      description="Argent virtuel : aucun ordre ne part sur un vrai marché."
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Portefeuille"
            glossaryCode="portfolio"
            options={portfolios.map((item) => ({
              value: item.id,
              label: `${item.name} (${item.referenceCurrency})`,
            }))}
            {...form.register("portfolioId", {
              onChange: (event: { target: { value: string } }) => {
                onPortfolioChange(event.target.value);
              },
            })}
          />
          <SelectField
            label="Instrument"
            glossaryCode="instrument"
            options={[
              { value: "", label: "Choisir un instrument" },
              ...tradable.map((item) => ({
                value: item.symbol,
                label: `${item.symbol} · ${item.name} · ${ASSET_CLASS_LABELS[item.assetClass].singular} (${item.currency})`,
              })),
            ]}
            {...form.register("symbol")}
          />
        </div>
        {instrument !== undefined && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-live="polite">
            <span>
              Dernier prix :{" "}
              {live === undefined ? (
                <span className="text-text-muted">pas encore reçu</span>
              ) : (
                <>
                  <LivePrice live={live} tickSize={instrument.tickSize} /> {instrument.currency}
                </>
              )}
            </span>
            {market !== undefined && <SessionStateBadge state={market.sessionState} />}
            <span className="text-text-muted">
              Vous détenez {formatPlainNumber(held, 8)} {instrument.symbol}
            </span>
          </div>
        )}
        {market !== undefined && market.sessionState !== "OPEN" && (
          <Notice tone="info" title={`${market.name} est fermée`}>
            <p>
              Votre ordre attendra son ouverture ; un ordre « jour » vaut pour la prochaine séance.
            </p>
          </Notice>
        )}
        <Controller
          control={form.control}
          name="side"
          render={({ field }) => (
            <SegmentedControl
              label="Sens de l'ordre"
              value={field.value}
              options={[
                { value: "BUY", label: "Acheter" },
                { value: "SELL", label: "Vendre" },
              ]}
              onChange={field.onChange}
            />
          )}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Type d'ordre"
            glossaryCode={ORDER_TYPE_GLOSSARY_CODES[values.orderType]}
            options={(["MARKET", "LIMIT", "STOP", "STOP_LIMIT"] as const).map((type) => ({
              value: type,
              label: ORDER_TYPE_LABELS[type],
            }))}
            {...form.register("orderType")}
          />
          <TextField
            label="Quantité"
            glossaryCode="lot-size"
            inputMode="decimal"
            autoComplete="off"
            {...(instrument === undefined
              ? {}
              : { hint: `Multiple de ${instrument.lotSize.replace(".", ",")}` })}
            error={
              form.formState.errors.quantity?.message ??
              (values.quantity === "" ? undefined : problems.quantity)
            }
            {...form.register("quantity")}
          />
          {needsStop(values.orderType) && (
            <TextField
              label={`Seuil de déclenchement${instrument === undefined ? "" : ` (${instrument.currency})`}`}
              glossaryCode="stop-order"
              inputMode="decimal"
              autoComplete="off"
              error={
                form.formState.errors.stopPrice?.message ??
                (values.stopPrice === "" ? undefined : problems.stopPrice)
              }
              {...form.register("stopPrice")}
            />
          )}
          {needsLimit(values.orderType) && (
            <TextField
              label={`Cours limite${instrument === undefined ? "" : ` (${instrument.currency})`}`}
              glossaryCode="limit-order"
              inputMode="decimal"
              autoComplete="off"
              error={
                form.formState.errors.limitPrice?.message ??
                (values.limitPrice === "" ? undefined : problems.limitPrice)
              }
              {...form.register("limitPrice")}
            />
          )}
          <SelectField
            label="Validité"
            glossaryCode={TIME_IN_FORCE_GLOSSARY_CODES[values.timeInForce]}
            options={(["DAY", "GTC"] as const).map((validity) => ({
              value: validity,
              label: TIME_IN_FORCE_LABELS[validity],
            }))}
            {...form.register("timeInForce")}
          />
        </div>
        {values.side === "BUY" && (
          <fieldset className="flex flex-col gap-3 rounded-card border border-border p-4">
            <legend className="px-1 text-sm font-medium text-text">
              Protéger la position (facultatif)
            </legend>
            <p className="text-sm text-text-muted">
              Active dès l'exécution de l'achat : un seuil franchi vend toute la position au marché.
            </p>
            <ProtectionFields
              register={(name) => form.register(name)}
              currency={instrument?.currency ?? ""}
              errors={{
                ...(values.stopLossPrice === "" ? {} : { stopLossPrice: problems.stopLossPrice }),
                ...(values.takeProfitPrice === ""
                  ? {}
                  : { takeProfitPrice: problems.takeProfitPrice }),
                ...(values.trailingPercent === ""
                  ? {}
                  : { trailingPercent: problems.trailingPercent }),
              }}
            />
          </fieldset>
        )}
        <section
          aria-label="Coût estimé"
          className="rounded-card border border-border bg-surface-2 p-4"
        >
          <h3 className="mb-3 text-base">Coût estimé, au prix du moment</h3>
          <OrderEstimate
            preview={currentEstimate?.preview ?? null}
            problem={currentEstimate?.problem ?? null}
            isLoading={isEstimating || (requestText !== "" && currentEstimate === null)}
            currency={instrument?.currency ?? ""}
            tickSize={instrument?.tickSize ?? "0.01"}
          />
        </section>
        <section
          aria-label="Feu de risque"
          className="rounded-card border border-border bg-surface-2 p-4"
        >
          <h3 className="mb-3 text-base">
            <TermLabel label="Feu de risque" code="risk-light" />
          </h3>
          <RiskLight
            check={risk.check}
            problem={risk.problem}
            isLoading={risk.isLoading}
            symbol={instrument?.symbol ?? ""}
          />
        </section>
        {place.isError && <ProblemNotice problem={toProblem(place.error)} />}
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={place.isPending || instrument === undefined || risk.check?.isBlocked === true}
          >
            {values.side === "BUY" ? "Acheter" : "Vendre"}
            {instrument === undefined || values.quantity === ""
              ? ""
              : ` ${values.quantity} ${instrument.symbol}`}
          </Button>
        </div>
      </form>
    </Card>
  );
}
