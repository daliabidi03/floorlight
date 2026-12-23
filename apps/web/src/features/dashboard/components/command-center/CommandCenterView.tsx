import type { ReactNode } from "react";
import { useSearchParams } from "react-router";

import { useQuoteSubscriptions } from "@/features/markets/hooks/useLiveQuotes";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCommandCenter } from "../../hooks/useCommandCenter";
import type { DashboardRole } from "../../utils/dashboard-role";
import { IntelligenceZone } from "./IntelligenceZone";
import { MarketPulseZone } from "./MarketPulseZone";
import { NextStepsZone } from "./NextStepsZone";
import { PositionZone } from "./PositionZone";
import { RadarZone } from "./RadarZone";
import { ZONE_PANEL } from "./zone-styles";

/** Les indices du pouls, suivis en direct dès l'ouverture (une seule photo, puis le WebSocket). */
const PULSE_SYMBOLS = ["CAC40", "SPX", "SX5E", "TUNINDEX"];
/** L'Horloge des places avance d'une minute en une minute. */
const CLOCK_TICK_MS = 60_000;

/** La place d'une zone en attente : sa hauteur est réservée, rien ne bouge à son arrivée (CLS). */
function ZoneSkeleton({ label, className }: { label: string; className: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className={`${ZONE_PANEL} bg-surface-1 p-5 ${className}`}
    >
      <Skeleton className="h-full w-full" />
    </div>
  );
}

/** Une zone dont le service n'a pas répondu : elle le dit, et garde sa place. */
function ZoneUnavailable({ title, className }: { title: string; className: string }) {
  return (
    <section
      aria-label={title}
      className={`${ZONE_PANEL} justify-center bg-surface-1 p-5 ${className}`}
    >
      <p className="text-sm text-text-muted">{title} : données indisponibles pour le moment.</p>
    </section>
  );
}

/**
 * Le Financial Command Center (EXT-243, partie B) : en 5 secondes, ce qui se passe sur les marchés,
 * où en est le capital, ce qui mérite l'attention, ce qu'on peut explorer et quoi faire ensuite.
 * Une mise en page asymétrique sur 12 colonnes : le Pouls des marchés (8) et la position (4), puis
 * le Radar (5), la prochaine étape (3) et l'espace d'intelligence (4). Les autres rôles gardent le
 * Pouls et le Radar. L'administrateur accède d'abord à la supervision.
 */
export function CommandCenterView({
  role,
  roleContent,
}: {
  role: DashboardRole;
  roleContent: ReactNode;
}) {
  const [search, setSearch] = useSearchParams();
  const { center, isLoading, problem, retry } = useCommandCenter(search.get("portfolio"));
  useQuoteSubscriptions(PULSE_SYMBOLS);
  const now = useNow(CLOCK_TICK_MS);
  const timeZone = usePreferencesStore((state) => state.timezone);
  const isLearner = role === "TRADER";
  const pulseWidth = isLearner ? "lg:col-span-8" : "lg:col-span-7";
  const choosePortfolio = (portfolioId: string) => {
    setSearch((current) => {
      const next = new URLSearchParams(current);
      next.set("portfolio", portfolioId);
      return next;
    });
  };
  if (center === null && problem !== null && !isLoading) {
    return (
      <ErrorState
        message="Le tableau de bord ne s'est pas chargé : les marchés, la position et le Radar ne peuvent pas s'afficher."
        onRetry={retry}
      />
    );
  }
  const pulse =
    center === null ? (
      <ZoneSkeleton
        label="Pouls des marchés en chargement"
        className={`min-h-[18rem] ${pulseWidth}`}
      />
    ) : center.pulse === null ? (
      <ZoneUnavailable title="Pouls des marchés" className={`min-h-[18rem] ${pulseWidth}`} />
    ) : (
      <MarketPulseZone pulse={center.pulse} now={now} timeZone={timeZone} className={pulseWidth} />
    );
  return (
    <div className="flex flex-col gap-4">
      {!isLearner && roleContent}
      <div className="grid grid-cols-1 gap-x-3 gap-y-2 lg:grid-cols-12">
        {pulse}
        {isLearner ? (
          center === null ? (
            <ZoneSkeleton
              label="Votre position en chargement"
              className="min-h-[18rem] lg:col-span-4"
            />
          ) : center.position === null ? null : (
            <PositionZone position={center.position} onChoosePortfolio={choosePortfolio} />
          )
        ) : center === null ? (
          <ZoneSkeleton label="Radar en chargement" className="min-h-[18rem] lg:col-span-5" />
        ) : (
          <RadarZone events={center.radar} className="lg:col-span-5" />
        )}
        {isLearner &&
          (center === null ? (
            <ZoneSkeleton
              label="Radar, prochaine étape et espace d'intelligence en chargement"
              className="min-h-[18rem] lg:col-span-12"
            />
          ) : (
            <>
              <RadarZone events={center.radar} className="lg:col-span-5" />
              <NextStepsZone steps={center.nextSteps} />
              <IntelligenceZone intelligence={center.intelligence} />
            </>
          ))}
      </div>
    </div>
  );
}
