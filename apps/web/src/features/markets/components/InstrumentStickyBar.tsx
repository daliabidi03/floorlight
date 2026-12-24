import { ArrowLeftRight } from "lucide-react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { InstrumentBarQuote } from "./InstrumentBarQuote";
import { InstrumentLogo } from "./InstrumentLogo";
import { WatchButton } from "./WatchButton";

/**
 * La rangée collée au-dessus des onglets de la fiche (EXT-230) : l'instrument (logo, symbole, nom),
 * son dernier cours, sa variation et l'origine du cours, et les actions « Suivre » et « Trader »,
 * à portée pendant tout le défilement, téléphone compris.
 */
export function InstrumentStickyBar({
  instrument,
  isQuoteShown = true,
}: {
  instrument: InstrumentDetail;
  /** Faux tant que l'en-tête de la fiche, qui montre déjà le cours, est à l'écran (EXT-242). */
  isQuoteShown?: boolean;
}) {
  const { hasPermission } = useCurrentUser();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        {/* L'en-tête, juste au-dessus, dit déjà le nom : la rangée ne le répète qu'une fois collée */}
        <span className={classNames("flex min-w-0 items-center gap-2", !isQuoteShown && "sr-only")}>
          <InstrumentLogo
            logoUrl={instrument.logoUrl}
            name={instrument.name}
            symbol={instrument.symbol}
          />
          <span className="font-numeric text-sm font-medium text-text">{instrument.symbol}</span>
          <span className="hidden truncate text-sm text-text-muted sm:inline">
            {instrument.name}
          </span>
        </span>
        {isQuoteShown && <InstrumentBarQuote instrument={instrument} />}
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <WatchButton symbol={instrument.symbol} />
        {instrument.isTradable && hasPermission("order:place") && (
          <ButtonLink
            to={`/trade?symbol=${encodeURIComponent(instrument.symbol)}`}
            icon={<ArrowLeftRight size={16} aria-hidden="true" />}
          >
            Trader {instrument.symbol}
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
