import { usePortfolioPerformance } from "@/features/portfolios/hooks/usePortfolioPerformance";
import { usePortfolioRiskLight } from "@/features/portfolios/hooks/usePortfolioRiskLight";
import { usePortfolio } from "@/features/portfolios/hooks/usePortfolios";
import { formatAmount, formatSignedAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MutedDecimals } from "@/shared/ui/MutedDecimals";
import { Skeleton } from "@/shared/ui/Skeleton";

import { dailyMoves } from "../utils/value-periods";

/** Les dernières séances dessinées en barres : un mois de bourse environ. */
const SHOWN_SESSIONS = 30;

const LIGHTS: Record<string, { label: string; color: string }> = {
  GREEN: { label: "Feu vert", color: "var(--gain)" },
  ORANGE: { label: "Feu orange", color: "var(--warning)" },
  RED: { label: "Feu rouge", color: "var(--loss)" },
};

/** Une valeur clé de la carte : libellé court avec ⓘ, montant aux décimales atténuées. */
function KeyValue({
  label,
  code,
  amount,
  currency,
}: {
  label: string;
  code: GlossaryCode;
  amount: string | null;
  currency: ReferenceCurrency;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="flex items-center gap-0.5 text-xs text-text-muted">
        {label}
        <InfoBubble code={code} label={label} />
      </dt>
      <dd className="font-numeric text-base text-text">
        {amount === null ? "—" : <MutedDecimals text={formatAmount(amount, currency)} />}
      </dd>
    </div>
  );
}

/**
 * La carte « Gain / perte » du tableau de bord (EXT-89) : le résultat depuis l'ouverture en grand,
 * les variations de chaque séance en fines barres verticales (or pour un gain, gris pour une perte),
 * le feu de risque en pilule lumineuse et quatre valeurs clés. Tout vient de l'API ; seules les
 * hauteurs des barres sont calculées ici, à partir des valeurs de fin de journée.
 */
export function ProfitLossCard({ portfolio }: { portfolio: PortfolioResponse }) {
  const live = usePortfolio(portfolio.id);
  const { performance } = usePortfolioPerformance(portfolio.id);
  const { riskLight } = usePortfolioRiskLight(portfolio.id);
  const shown = live.portfolio ?? portfolio;
  const currency = shown.referenceCurrency;
  const moves = performance === null ? [] : dailyMoves(performance.points, SHOWN_SESSIONS);
  const largest = Math.max(...moves.map((move) => Math.abs(move.value)), 0);
  const gains = moves.filter((move) => move.value > 0).length;
  const losses = moves.filter((move) => move.value < 0).length;
  const profit = Number(shown.profitSinceStart);
  const light = riskLight === null ? null : (LIGHTS[riskLight.light] ?? null);

  return (
    <section
      aria-labelledby="gain-perte"
      className="flex min-w-0 flex-col gap-5 rounded-card border border-border bg-surface-1 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 id="gain-perte" className="font-sans text-sm font-normal text-text-muted">
            Gain / perte
          </h2>
          <InfoBubble code="profit-since-start" label="Gain / perte" />
        </div>
        {riskLight !== null && light !== null && (
          <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-border bg-bg px-3 text-xs text-text">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ background: light.color, boxShadow: `0 0 10px 1px ${light.color}` }}
            />
            {light.label} · {formatPlainNumber(riskLight.score)}/100
            <InfoBubble code="risk-light" label="Feu de risque" />
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <ChangeValue
          ratio={profit}
          direction={profit}
          text={formatSignedAmount(shown.profitSinceStart, currency)}
          className="font-sans text-[2rem] leading-none font-medium tabular-nums"
        />
        <span className="text-xs text-text-muted">depuis l'ouverture</span>
      </div>
      {performance === null ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <div className="flex flex-col gap-2">
          <div
            role="img"
            aria-label={`${formatPlainNumber(moves.length)} séances : ${formatPlainNumber(gains)} en hausse, ${formatPlainNumber(losses)} en baisse`}
            className="flex h-28 items-stretch gap-[3px]"
          >
            {Array.from({ length: SHOWN_SESSIONS }, (_, slot) => {
              const move = moves[slot];
              if (move === undefined) {
                // Les séances à venir de la période : une place en pointillé, sans valeur
                return (
                  <span
                    key={`slot-${String(slot)}`}
                    className="mx-auto my-auto h-1/2 w-full max-w-2 min-w-0 flex-1 rounded-full border border-dashed border-border"
                  />
                );
              }
              const height = largest === 0 ? 0 : (Math.abs(move.value) / largest) * 100;
              return (
                // Une barre fine, même quand la carte prend toute la largeur (1 024 à 1 279 px)
                <span
                  key={move.day}
                  className="mx-auto flex w-full max-w-2 min-w-0 flex-1 flex-col"
                >
                  {/* Un gain monte au-dessus de la ligne du zéro, une perte descend dessous */}
                  <span className="flex flex-1 items-end">
                    {move.value > 0 && (
                      <span
                        className="w-full rounded-full bg-accent"
                        style={{ height: `${String(Math.max(height, 4))}%` }}
                      />
                    )}
                  </span>
                  <span className="h-px w-full bg-border" />
                  <span className="flex flex-1 items-start">
                    {move.value < 0 && (
                      <span
                        className="w-full rounded-full bg-text-muted/50"
                        style={{ height: `${String(Math.max(height, 4))}%` }}
                      />
                    )}
                  </span>
                </span>
              );
            })}
          </div>
          <p className="text-xs text-text-muted">
            {moves.length === 0
              ? "Les barres arrivent avec les premières séances."
              : `${formatPlainNumber(moves.length)} séances · or : gain, gris : perte`}
          </p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-4">
        <KeyValue
          label="Liquidités"
          code="available-cash"
          amount={shown.cash}
          currency={currency}
        />
        <KeyValue
          label="Investi"
          code="invested-value"
          amount={shown.investedValue}
          currency={currency}
        />
        <KeyValue
          label="Réalisé"
          code="realized-pnl"
          amount={performance?.realizedPnl ?? null}
          currency={currency}
        />
        <KeyValue
          label="Latent"
          code="unrealized-pnl"
          amount={performance?.unrealizedPnl ?? null}
          currency={currency}
        />
      </dl>
    </section>
  );
}
