import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Clock } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { createPortal } from "react-dom";

import { portfolioOptionLabel } from "@/features/portfolios/utils/portfolio-label";
import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { InstrumentLogo } from "@/features/markets/components/InstrumentLogo";
import { LivePrice } from "@/features/markets/components/LivePrice";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { SessionStateBadge } from "@/features/markets/components/SessionStateBadge";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { quoteFreshness } from "@/features/markets/utils/quote-freshness";
import { instrumentKind } from "@/features/markets/utils/labels";
import { formatAmount } from "@/shared/i18n/currencies";
import { formatPlainNumber } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type {
  OrderPreviewResponse,
  OrderResponse,
  PortfolioResponse,
  PositionResponse,
} from "@/shared/lib/api/generated/core-api";
import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { ComboboxField } from "@/shared/ui/ComboboxField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";
import { TextAreaField } from "@/shared/ui/TextAreaField";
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
  estimatedTotal,
  orderProblems,
  orderSchema,
  riskRequest,
  MAX_NOTE_LENGTH,
  toPlacedRequest,
  toRequest,
} from "../utils/order-form";
import { EstimateSources } from "./EstimateSources";
import { OrderEstimate } from "./OrderEstimate";
import { ProtectionFields } from "./ProtectionFields";
import { withChartPrice } from "../utils/chart-order";
import { closedWindowReason } from "../utils/trading-window";
import { RiskLight } from "./RiskLight";
import { TradeTower } from "./TradeTower";
import { TradingGuideModal } from "./TradingGuideModal";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";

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
  onSymbolChange: (symbol: string) => void;
  /** Cours cliqué sur le graphique (EXT-244) ; `count` distingue deux clics au même cours. */
  pricePick: { price: string; count: number } | null;
  /** Grand écran : la place de la tour à côté du ticket. Sans elle, la tour est dans le ticket. */
  towerSlot: HTMLElement | null;
}

/** Panneau de résultat du ticket : du verre clair, et non un champ grisé qui paraît désactivé. */
const RESULT_PANEL = "rounded-field border border-[var(--glass-border)] bg-[var(--glass-fill)] p-3";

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
  onSymbolChange,
  pricePick,
  towerSlot,
}: OrderTicketProps) {
  const titleId = useId();
  const reasonId = useId();
  const notify = useToastStore((state) => state.notify);
  const place = usePlaceOrderAction();
  const { mutate: requestPreview, isPending: isEstimating } = useOrderPreview();
  const { markets } = useMarketStatuses();
  // Estimation rangée avec la requête qu'elle concerne : une estimation périmée n'est jamais montrée
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  // Clé d'envoi : gardée pour un nouvel essai du même ordre, renouvelée dès qu'il change
  const [submission, setSubmission] = useState<{ request: string; key: string } | null>(null);
  const [isProtectionOpen, setProtectionOpen] = useState(false);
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
      note: "",
    },
  });
  const values = useWatch({ control: form.control }) as OrderValues;
  const tradable = instruments.filter((item) => item.isTradable);
  const instrument = tradable.find((item) => item.symbol === values.symbol);
  const market = markets.find((item) => item.code === instrument?.marketCode);
  const { quotes } = useLiveQuotes(instrument === undefined ? [] : [instrument.symbol]);
  const feed = useMarketFeedStatus().status;
  const platformSource = feed?.source;
  const timezone = usePreferencesStore((state) => state.timezone);
  const live = instrument === undefined ? undefined : quotes[instrument.symbol];
  // Le délai du fournisseur, à côté du prix qui décide de l'ordre
  const delayNote =
    instrument === undefined || live === undefined
      ? ""
      : quoteFreshness(instrument, live.quote, feed?.realDelayed, timezone).short;
  const held = positions.find((position) => position.symbol === values.symbol)?.quantity ?? "0";
  const portfolio = portfolios.find((item) => item.id === values.portfolioId);
  const problems = instrument === undefined ? {} : orderProblems(values, instrument);
  // Heure d'ouverture de l'écran : le serveur vérifie de nouveau à l'envoi
  const [openedAt] = useState(() => Date.now());
  const closedReason = portfolio === undefined ? null : closedWindowReason(portfolio, openedAt);
  const blockedReason =
    closedReason ??
    (instrument !== undefined && values.quantity === "" ? "Indiquez une quantité." : null);
  const isComplete =
    closedReason === null &&
    instrument !== undefined &&
    portfolio !== undefined &&
    Object.keys(problems).length === 0;
  const requestText = isComplete ? JSON.stringify(toRequest(values)) : "";
  const currentEstimate = estimate?.request === requestText ? estimate : null;
  const risk = usePreTradeCheck(isComplete ? riskRequest(values) : null);
  const total = estimatedTotal(currentEstimate?.preview ?? null);

  useEffect(() => {
    if (pricePick === null) {
      return;
    }
    const picked = withChartPrice(form.getValues("orderType"), pricePick.price);
    for (const [field, value] of Object.entries(picked)) {
      form.setValue(field as "limitPrice", value, { shouldDirty: true });
      form.clearErrors(field as "limitPrice");
    }
  }, [pricePick, form]);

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
    const request = toPlacedRequest(submitted);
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

  // Rien à évaluer encore : une seule phrase, au lieu de deux cadres vides
  const isBlank =
    risk.check === null &&
    risk.problem === null &&
    !risk.isLoading &&
    requestText === "" &&
    currentEstimate === null;

  const tower = instrument !== undefined && (
    <section
      aria-label="Tour du capital"
      className={towerSlot === null ? RESULT_PANEL : "rounded-card surface-glass border p-5"}
    >
      <h3 className="mb-2 text-sm font-medium text-text-muted">Votre capital, étage par étage</h3>
      <TradeTower
        check={risk.check}
        isLoading={risk.isLoading}
        hasProblem={risk.problem !== null}
        symbol={instrument.symbol}
        held={held}
        soldQuantity={
          values.side === "SELL" ? Number(normalizeDecimalInput(values.quantity)) : null
        }
        closedReason={closedReason}
      />
    </section>
  );

  // Un seuil saisi reste visible : il compte dans l'ordre et peut porter une erreur
  const hasProtection =
    values.stopLossPrice !== "" || values.takeProfitPrice !== "" || values.trailingPercent !== "";
  return (
    <section aria-labelledby={titleId} className="rounded-card surface-glass flex flex-col border">
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col">
        <div className="flex flex-col gap-4 p-5 xl:[@media(max-height:950px)]:gap-2 xl:[@media(max-height:950px)]:p-3">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={titleId} className="text-lg text-text">
              Votre ordre
            </h2>
            <TradingGuideModal />
          </header>
          <SelectField
            label="Portefeuille"
            glossaryCode="portfolio"
            options={portfolios.map((item) => ({
              value: item.id,
              label: `${portfolioOptionLabel(item)} (${item.referenceCurrency})`,
            }))}
            {...form.register("portfolioId", {
              onChange: (event: { target: { value: string } }) => {
                onPortfolioChange(event.target.value);
              },
            })}
          />
          <Controller
            control={form.control}
            name="symbol"
            render={({ field }) => (
              <ComboboxField
                label="Instrument"
                glossaryCode="instrument"
                placeholder="Tapez un nom ou un symbole"
                emptyMessage="Aucun instrument négociable ne correspond."
                options={tradable.map((item) => ({
                  value: item.symbol,
                  label: `${item.symbol} · ${item.name}`,
                  detail: `${instrumentKind(item)} · ${item.currency}`,
                }))}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  onSymbolChange(next);
                }}
                ref={field.ref}
              />
            )}
          />
          {/* La quantité reste à portée du sens et du bouton sur les écrans de projection. */}
          <div className="contents xl:[@media(max-height:950px)]:grid xl:[@media(max-height:950px)]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:[@media(max-height:950px)]:items-end xl:[@media(max-height:950px)]:gap-3">
            <Controller
              control={form.control}
              name="side"
              render={({ field }) => (
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <SegmentedControl
                      label="Sens de l'ordre"
                      size="large"
                      value={field.value}
                      options={[
                        { value: "BUY", label: "Acheter" },
                        { value: "SELL", label: "Vendre" },
                      ]}
                      onChange={field.onChange}
                    />
                  </div>
                  <InfoBubble code="order-side" label="Sens de l'ordre" />
                </div>
              )}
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
          </div>
          {instrument !== undefined && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-live="polite">
              {/* Le logo seul : le champ au-dessus dit déjà le symbole et le nom */}
              <span className="inline-flex items-center gap-2">
                <InstrumentLogo
                  logoUrl={instrument.logoUrl}
                  name={instrument.name}
                  symbol={instrument.symbol}
                />
                <span>
                  Dernier prix :{" "}
                  {live === undefined ? (
                    <span className="text-text-muted">pas encore reçu</span>
                  ) : (
                    <>
                      <LivePrice live={live} tickSize={instrument.tickSize} /> {instrument.currency}{" "}
                      <QuoteSourceMark
                        source={live.quote.source}
                        provider={instrument.quoteProvider}
                        platformSource={platformSource}
                      />
                      {delayNote !== "" && <span className="text-text-muted"> · {delayNote}</span>}
                    </>
                  )}
                </span>
              </span>
              {market !== undefined && <SessionStateBadge state={market.sessionState} />}
              <span className="text-text-muted">
                Vous détenez {formatPlainNumber(held, 8)} {instrument.symbol}
              </span>
            </div>
          )}
          {market !== undefined && market.sessionState !== "OPEN" && (
            // Une ligne sans cadre : Sens, Type, Quantité et Total tiennent dans le premier écran
            // à 1 440 × 900 (critique du lot C) ; la validité dit ce que devient un ordre « jour »
            <p role="status" className="-mt-2 flex items-start gap-1.5 text-xs text-info-text">
              <Clock size={14} aria-hidden="true" className="mt-px shrink-0" />
              {market.name} est fermée : l'ordre attendra son ouverture.
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:[&_select]:text-sm">
            <SelectField
              label="Type d'ordre"
              glossaryCode={ORDER_TYPE_GLOSSARY_CODES[values.orderType]}
              options={(["MARKET", "LIMIT", "STOP", "STOP_LIMIT"] as const).map((type) => ({
                value: type,
                label: ORDER_TYPE_LABELS[type],
              }))}
              {...form.register("orderType")}
            />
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
          {towerSlot === null ? tower : createPortal(tower, towerSlot)}
          {/* Le feu de risque juste après la quantité, avant les champs facultatifs : visible sans
          faire défiler le ticket à 1 440 × 900, au-dessus du pied fixe (AUD-31) */}
          {closedReason !== null ? null : isBlank ? (
            <div className="flex items-center gap-3 rounded-field bg-surface-2 px-3 py-2.5">
              {/* La place du feu est visible avant l'ordre, éteinte tant que rien n'est mesuré */}
              <span aria-hidden="true" className="flex shrink-0 gap-1">
                <span className="size-3 rounded-full border border-border bg-surface-1" />
                <span className="size-3 rounded-full border border-border bg-surface-1" />
                <span className="size-3 rounded-full border border-border bg-surface-1" />
              </span>
              <p className="text-sm text-text-muted">
                Choisissez l'instrument et la quantité : le risque et le coût s'affichent ici.
              </p>
            </div>
          ) : (
            <>
              <section aria-label="Feu de risque" className={RESULT_PANEL}>
                <h3 className="mb-2 text-sm font-medium text-text-muted">
                  <TermLabel label="Feu de risque" code="risk-light" />
                </h3>
                <RiskLight
                  check={risk.check}
                  problem={risk.problem}
                  isLoading={risk.isLoading}
                  symbol={instrument?.symbol ?? ""}
                />
              </section>
              <section aria-label="Coût estimé" className={RESULT_PANEL}>
                <h3 className="mb-2 text-sm font-medium text-text-muted">
                  Coût estimé, au prix du moment
                </h3>
                <OrderEstimate
                  preview={currentEstimate?.preview ?? null}
                  problem={currentEstimate?.problem ?? null}
                  isLoading={isEstimating || (requestText !== "" && currentEstimate === null)}
                  currency={instrument?.currency ?? ""}
                  tickSize={instrument?.tickSize ?? "0.01"}
                />
                {instrument !== undefined && <EstimateSources symbol={instrument.symbol} />}
              </section>
            </>
          )}
          {values.side === "BUY" && (
            <details
              open={isProtectionOpen || hasProtection}
              className="group rounded-field border border-border"
            >
              <summary
                onClick={(event) => {
                  // Ouvert ou fermé par l'état seul : le navigateur ne referme pas un seuil saisi
                  event.preventDefault();
                  setProtectionOpen((isOpen) => !isOpen);
                }}
                className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-field px-3 text-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
              >
                Protéger (facultatif)
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <div className="flex flex-col gap-3 px-3 pb-3">
                <p className="text-sm text-text-muted">
                  Active dès l'exécution de l'achat : un seuil franchi vend toute la position au
                  marché.
                </p>
                <ProtectionFields
                  register={(name) => form.register(name)}
                  currency={instrument?.currency ?? ""}
                  errors={{
                    ...(values.stopLossPrice === ""
                      ? {}
                      : { stopLossPrice: problems.stopLossPrice }),
                    ...(values.takeProfitPrice === ""
                      ? {}
                      : { takeProfitPrice: problems.takeProfitPrice }),
                    ...(values.trailingPercent === ""
                      ? {}
                      : { trailingPercent: problems.trailingPercent }),
                  }}
                />
              </div>
            </details>
          )}
          <details className="group rounded-field border border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-field px-3 text-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
              Raison (facultatif)
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            {/* La bulle hors du résumé : un bouton dans un <summary> serait un contrôle imbriqué */}
            <div className="flex flex-col gap-1 px-3 pb-3">
              <p className="flex items-center gap-1 text-xs text-text-muted">
                Elle revient dans l'analyse de l'ordre.
                <InfoBubble code="order-reason" label="Raison de l'ordre" />
              </p>
              <TextAreaField
                label="Pourquoi cet ordre ?"
                rows={2}
                maxLength={MAX_NOTE_LENGTH}
                hint="Une phrase : on juge mieux une décision à ses raisons qu'à son seul résultat."
                error={form.formState.errors.note?.message}
                {...form.register("note")}
              />
            </div>
          </details>
          {place.isError && <ProblemNotice problem={toProblem(place.error)} />}
        </div>
        {/* Le bouton reste visible : sur tablette et sur grand écran, le pied du ticket reste collé en
        bas de l'écran tant que le ticket est à l'écran (lot 9, ADR-049 D4). Sur un téléphone, il suit le formulaire : collé au-dessus de la
        barre de navigation, il en cachait les champs (ADR-102 D9) */}
        <div
          data-ticket-footer
          className="z-10 flex flex-col gap-2 rounded-b-card border-t border-border bg-surface-1 px-5 py-4 md:sticky md:bottom-0 xl:[@media(max-height:950px)]:gap-1 xl:[@media(max-height:950px)]:px-3 xl:[@media(max-height:950px)]:py-2"
        >
          <p className="flex min-h-8 items-baseline justify-between gap-3" aria-live="polite">
            <span className="text-sm text-text-muted">Total estimé</span>
            {total === null || portfolio === undefined ? (
              <span className="text-sm text-text-muted">à calculer</span>
            ) : (
              <span className="font-display text-2xl font-normal tracking-tight lining-nums tabular-nums">
                {formatAmount(total, portfolio.referenceCurrency)}
              </span>
            )}
          </p>
          {blockedReason !== null && (
            <p id={reasonId} className="text-sm text-warning-text">
              {blockedReason}
            </p>
          )}
          <Button
            type="submit"
            className="w-full"
            aria-describedby={blockedReason === null ? undefined : reasonId}
            disabled={
              place.isPending ||
              instrument === undefined ||
              closedReason !== null ||
              problems.quantity !== undefined ||
              risk.check?.isBlocked === true
            }
          >
            {values.side === "BUY" ? "Acheter" : "Vendre"}
            {instrument === undefined || values.quantity === ""
              ? ""
              : ` ${values.quantity} ${instrument.symbol}`}
          </Button>
        </div>
      </form>
    </section>
  );
}
