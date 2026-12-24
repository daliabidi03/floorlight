import type { ReactNode } from "react";
import { useSearchParams } from "react-router";

import { useQuoteSubscriptions } from "@/features/markets/hooks/useLiveQuotes";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCommandCenter } from "../../hooks/useCommandCenter";
import type { DashboardRole } from "../../utils/dashboard-role";
import { MarketPulseZone } from "./MarketPulseZone";
import { NextStepsZone } from "./NextStepsZone";
import { PositionZone } from "./PositionZone";
import { RadarZone } from "./RadarZone";
import { ZONE_PANEL } from "./zone-styles";

/** Les indices du pouls, suivis en direct : leurs valeurs viennent du tableau de bord, puis du WebSocket. */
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
 * Le Financial Command Center (EXT-243, partie B). L'apprenant y voit trois blocs, dans l'ordre de
 * sa décision (audit du 23/12/2026) : sa position, sa prochaine étape, puis les marchés. Le Radar et
 * l'espace d'intelligence sont dans la vue détaillée. Les autres rôles voient
 * le Pouls des marchés (7 colonnes sur 12) et le Radar (5), puis leur espace à ouvrir
 * (`roleContent`) : leur état tient déjà dans la bande au-dessus.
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
  useQuoteSubscriptions(PULSE_SYMBOLS, { withSnapshot: false });
  const now = useNow(CLOCK_TICK_MS);
  const timeZone = usePreferencesStore((state) => state.timezone);
  const isLearner = role === "TRADER";
  const pulseWidth = isLearner ? "lg:col-span-12" : "lg:col-span-7";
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
      <div className="grid grid-cols-1 gap-x-3 gap-y-2 lg:grid-cols-12">
        {isLearner ? (
          <>
            {center === null ? (
              <ZoneSkeleton
                label="Votre position et votre prochaine étape en chargement"
                className="min-h-[18rem] lg:col-span-12"
              />
            ) : (
              <>
                {center.position !== null && (
                  <PositionZone position={center.position} onChoosePortfolio={choosePortfolio} />
                )}
                <NextStepsZone steps={center.nextSteps} />
              </>
            )}
            {pulse}
          </>
        ) : (
          <>
            {pulse}
            {center === null ? (
              <ZoneSkeleton label="Radar en chargement" className="min-h-[18rem] lg:col-span-5" />
            ) : (
              <RadarZone events={center.radar} className="lg:col-span-5" />
            )}
          </>
        )}
      </div>
      {!isLearner && roleContent}
    </div>
  );
}
