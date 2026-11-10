import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { AssetClass, PublicFiguresResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { FigureQuestion } from "@/shared/ui/FigureQuestion";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { classProvenance } from "../utils/provenance";
import { HomeSectionTitle } from "./HomeSectionTitle";

const SMALLER_CLASSES: { assetClass: AssetClass; token: string }[] = [
  { assetClass: "FOREX", token: "--ray-forex" },
  { assetClass: "BOND", token: "--ray-bond" },
  { assetClass: "COMMODITY", token: "--ray-commodity" },
];
const NOT_KNOWN = "—";

function countOf(figures: PublicFiguresResponse | null, assetClass: AssetClass): number | null {
  return (
    figures?.byAssetClass.find((share) => share.assetClass === assetClass)?.instruments ?? null
  );
}

function RayFigure({
  figures,
  assetClass,
  token,
  isLeading = false,
}: {
  figures: PublicFiguresResponse | null;
  assetClass: AssetClass;
  token: string;
  isLeading?: boolean;
}) {
  const count = countOf(figures, assetClass);
  const label = ASSET_CLASS_LABELS[assetClass].plural;
  const text = count === null ? NOT_KNOWN : formatPlainNumber(count);
  const share = count === null || figures === null ? 0 : (count / figures.tradable) * 100;
  const numberClasses = classNames(
    "font-display leading-none font-light tracking-[-0.02em] lining-nums tabular-nums",
    isLeading ? "text-[clamp(7rem,25vw,23rem)]" : "text-[clamp(3rem,6vw,5rem)]",
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-start gap-1">
        <p className={numberClasses}>
          {text}
          <span className="sr-only"> {label}</span>
        </p>
        {figures !== null && (
          <FigureQuestion
            provenance={classProvenance(figures, assetClass)}
            label={`${text} ${label}`}
          />
        )}
      </div>
      {/* La vraie part de la classe : les actions écrasent le reste, et c'est une information */}
      <div aria-hidden="true" className="h-0.5 w-full bg-[var(--hairline)]">
        <div
          className="h-full min-w-1"
          style={{
            width: `${String(share)}%`,
            background: `var(${token})`,
            boxShadow: `0 0 18px var(${token})`,
          }}
        />
      </div>
      <Link
        to={`/markets?classe=${assetClass}`}
        className="inline-flex min-h-10 w-fit items-center gap-1 text-lg hover:text-accent-text"
      >
        {label}
        <ArrowUpRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}

/**
 * Quatre marchés (ADR-033 D1) : la lumière se décompose en classes d'actifs. Les actions dominent à
 * leur vraie échelle ; devises, obligations et matières premières suivent. Chaque chiffre a son
 * bouton « ? », ouvert au clic (EXT-20).
 */
export function SpectrumSection() {
  const { figures } = usePublicFigures();
  return (
    <section aria-labelledby="quatre-marches" className="relative">
      <div aria-hidden="true" className="home-dawn h-32 md:h-56" />
      <div className="mx-auto flex max-w-[1500px] flex-col gap-12 px-4 pt-12 pb-20 md:px-8 md:pt-16 md:pb-28">
        <HomeSectionTitle id="quatre-marches" title="Quatre marchés, une seule salle." />
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-20">
          <RayFigure figures={figures} assetClass="EQUITY" token="--ray-equity" isLeading />
          <div className="flex flex-col gap-8">
            {SMALLER_CLASSES.map(({ assetClass, token }) => (
              <RayFigure key={assetClass} figures={figures} assetClass={assetClass} token={token} />
            ))}
          </div>
        </div>
        {figures !== null && (
          <p className="text-text-muted">
            Avec {formatPlainNumber(figures.instruments - figures.tradable)} indices suivis, qui ne
            se négocient pas : {formatPlainNumber(figures.instruments)} instruments en tout.
          </p>
        )}
      </div>
    </section>
  );
}
