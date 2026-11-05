import { useEffect, useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { LIGHT_LABELS } from "@/features/portfolios/utils/limit-labels";
import { formatMoney, formatPlainNumber } from "@/shared/i18n/format";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { RangeField } from "@/shared/ui/RangeField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceHint } from "@/shared/ui/SourceHint";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useDemoOrder } from "../hooks/useDemoOrder";
import { DEFAULT_ANNUAL_VOLATILITY, DEMO_CURRENCY, DEMO_PRICE } from "../utils/demo-order";
import { demoOrderProvenance } from "../utils/provenance";
import { HomeSectionTitle } from "./HomeSectionTitle";

const MIN_QUANTITY = 10;
const MAX_QUANTITY = 5_000;
const QUANTITY_STEP = 10;
const DEFAULT_QUANTITY = 100;
/** Un seul calcul quand le curseur s'arrête, pas un par cran. */
const SLIDER_REST_MS = 250;

function usd(amount: string) {
  return formatMoney(amount, DEMO_CURRENCY);
}

function TicketRow({
  label,
  amount,
  isTotal = false,
}: {
  label: string;
  amount: string;
  isTotal?: boolean;
}) {
  const provenance = demoOrderProvenance();
  return (
    <div className="flex items-baseline justify-between gap-6 py-2.5">
      <dt className={isTotal ? "text-base font-medium" : "text-text-muted"}>{label}</dt>
      <dd>
        <SourceHint
          provenance={provenance}
          label={`${label} : ${usd(amount)}`}
          className={
            isTotal
              ? "font-display text-[clamp(1.75rem,3.4vw,2.5rem)] font-light tracking-tight tabular-nums"
              : "font-numeric tabular-nums"
          }
        >
          {usd(amount)}
        </SourceHint>
      </dd>
    </div>
  );
}

/**
 * Un ordre a un prix (ADR-033 D1) : le visiteur règle une quantité et lit le ticket d'exécution du
 * vrai modèle (fourchette, glissement, frais), sur une action fictive à 100 USD. Le ticket est
 * l'objet du métier : il remplace ici trois cartes qui auraient décrit la même chose.
 */
export function OrderTicketSection() {
  const { ref, isNear } = useChapterVisibility();
  const [quantity, setQuantity] = useState(DEFAULT_QUANTITY);
  const settledQuantity = useDebouncedValue(quantity, SLIDER_REST_MS);
  const { outcome, isPlacing, problem, place } = useDemoOrder();

  useEffect(() => {
    if (isNear) {
      place(settledQuantity, DEFAULT_ANNUAL_VOLATILITY);
    }
  }, [isNear, place, settledQuantity]);

  const execution = outcome?.execution ?? null;
  return (
    <section ref={ref} aria-labelledby="ordre" className="home-band-indigo">
      <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-12 px-4 py-20 md:px-8 md:py-28 lg:grid-cols-12 lg:gap-16">
        <div className="flex flex-col gap-8 lg:col-span-6">
          <HomeSectionTitle
            id="ordre"
            title="Un ordre a un prix."
            lead="Déplacez le curseur : fourchette, glissement et frais se recalculent avec le modèle du simulateur."
          />
          <div className="max-w-md">
            <RangeField
              label="Actions achetées"
              value={quantity}
              min={MIN_QUANTITY}
              max={MAX_QUANTITY}
              step={QUANTITY_STEP}
              onChange={setQuantity}
              valueText={`${formatPlainNumber(quantity)} actions`}
            />
          </div>
        </div>
        <div className="lg:col-span-5 lg:col-start-8">
          <figure className="order-ticket px-6 pt-6 pb-8">
            <figcaption className="flex items-baseline justify-between gap-4 border-b border-dashed border-[var(--hairline)] pb-3">
              <span className="font-medium">Ticket d'exécution</span>
              <span className="text-sm text-text-muted">
                action fictive à {usd(String(DEMO_PRICE))}
              </span>
            </figcaption>
            {problem !== null ? (
              <div className="pt-4">
                <ProblemNotice problem={problem} />
              </div>
            ) : execution === null ? (
              <div aria-busy="true" className="flex flex-col gap-3 pt-4">
                {outcome === null || isPlacing ? (
                  <>
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </>
                ) : (
                  <p className="text-text-muted">
                    Feu {LIGHT_LABELS[outcome.risk.light].toLowerCase()} : cet ordre dépasse ce que
                    le contrôle du risque autorise. Il n'est pas exécuté.
                  </p>
                )}
              </div>
            ) : (
              <dl aria-busy={isPlacing}>
                <TicketRow label="Au prix du marché" amount={execution.marketValue} />
                <TicketRow label="Fourchette" amount={execution.spreadCost} />
                <TicketRow label="Glissement" amount={execution.impactCost} />
                <TicketRow label="Frais" amount={execution.commission} />
                <div className="mt-2 border-t border-dashed border-[var(--hairline)] pt-2">
                  <TicketRow label="Total débité" amount={execution.totalCost} isTotal />
                </div>
              </dl>
            )}
          </figure>
        </div>
      </div>
    </section>
  );
}
