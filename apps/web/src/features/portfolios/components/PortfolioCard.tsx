import { Check } from "lucide-react";
import { Link } from "react-router";

import { PortfolioSpectrum } from "@/features/dashboard/components/PortfolioSpectrum";
import { ValueSparkline } from "@/features/dashboard/components/ValueSparkline";
import { formatAmount } from "@/shared/i18n/currencies";
import { formatDate } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { usePortfolioPerformance } from "../hooks/usePortfolioPerformance";
import { portfolioName } from "../utils/portfolio-label";
import { ProfitLine } from "./ProfitLine";

/**
 * Un portefeuille dans la liste : sa valeur totale, son gain depuis le début, sa courbe, sa
 * répartition en spectre et ses liquidités. Courbe indisponible : la carte garde ses chiffres.
 */
export function PortfolioCard({
  portfolio,
  isSelected = false,
  onSelect,
}: {
  portfolio: PortfolioResponse;
  /** Dans la synthèse de « Mes portefeuilles » (EXT-228) : le portefeuille affiché en dessous. */
  isSelected?: boolean;
  /** Afficher ce portefeuille sous la synthèse ; sans elle, la carte n'a pas ce bouton. */
  onSelect?: () => void;
}) {
  const currency = portfolio.referenceCurrency;
  const { performance, isLoading } = usePortfolioPerformance(portfolio.id);
  return (
    <article
      className={classNames(
        // La carte commune (EXT-243, partie C) : surface pleine et filet, sans effet de verre
        "@container flex h-full flex-col gap-4 rounded-card border border-border bg-surface-1 p-(--card-padding)",
        isSelected && "outline-2 outline-accent outline-solid",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <h2 className="text-lg hyphens-auto">
          <Link
            to={`/portfolios/${portfolio.id}`}
            className="text-text underline-offset-4 hover:underline"
          >
            {portfolioName(portfolio.name)}
          </Link>
        </h2>
        <span className="flex shrink-0 gap-2">
          {portfolio.kind === "EXAMPLE" && <DataBadge kind="example" />}
          {portfolio.kind === "COMPETITION" && (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-text">
              Concours
            </span>
          )}
          <span className="rounded-full border border-border px-2 py-0.5 font-numeric text-xs text-text-muted">
            {currency}
          </span>
        </span>
      </header>
      {/* Carte large : les chiffres à gauche, la répartition à droite */}
      <div className="grid flex-1 grid-cols-1 gap-x-10 gap-y-4 @3xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-text-muted">
                <TermLabel label="Valeur totale" code="total-value" />
              </p>
              {/* Chiffres en Atkinson Hyperlegible Mono (docs/02 §3, EXT-107), comme au tableau de bord */}
              <p className="font-numeric text-2xl leading-tight font-normal text-text">
                {formatAmount(portfolio.totalValue, currency).replaceAll("\u202f", " ")}
              </p>
              <ProfitLine portfolio={portfolio} />
            </div>
            <div className="flex min-h-14 w-full max-w-60 items-center">
              {performance !== null && <ValueSparkline points={performance.points} />}
              {isLoading && <Skeleton className="h-14 w-full" />}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <PortfolioSpectrum portfolioId={portfolio.id} />
          <dl className="mt-auto grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-text-muted">
                <TermLabel label="Liquidités" code="available-cash" />
              </dt>
              <dd className="font-numeric">{formatAmount(portfolio.cash, currency)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">
                <TermLabel label="Valeur investie" code="invested-value" />
              </dt>
              <dd className="font-numeric">{formatAmount(portfolio.investedValue, currency)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-text-muted">
          Ouvert le {formatDate(portfolio.createdAt)}
          {portfolio.resetAt !== null && ` · réinitialisé le ${formatDate(portfolio.resetAt)}`}
        </p>
        {onSelect !== undefined && (
          <Button
            variant={isSelected ? "ghost" : "secondary"}
            size="sm"
            // L'état est dans le libellé (« Affiché ») : pas d'aria-pressed, qui le dirait deux fois
            aria-current={isSelected ? "true" : undefined}
            icon={isSelected ? <Check size={16} aria-hidden="true" /> : undefined}
            onClick={onSelect}
          >
            {/* Le portefeuille déjà affiché le dit, sans second bouton plein à l'écran ; le nom
            accessible commence par le texte visible (WCAG 2.5.3, AUD-38) */}
            {isSelected ? "Affiché" : "Afficher"}{" "}
            <span className="sr-only">« {portfolio.name} »</span>
          </Button>
        )}
      </div>
    </article>
  );
}
