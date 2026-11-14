import { Landmark, TriangleAlert } from "lucide-react";
import { Popover } from "radix-ui";

import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

import { useMarketStatuses } from "../hooks/useMarketStatuses";
import { SESSION_STATE_LABELS } from "../utils/labels";
import { SessionStateBadge } from "./SessionStateBadge";

/**
 * Horloge de séance, partie « marchés » (docs/02 §4) : combien de places sont en séance, et le
 * détail de chacune (état, prochain changement dans le fuseau de l'utilisateur).
 */
export function MarketsStatusMenu() {
  const { markets, error } = useMarketStatuses();
  const timezone = usePreferencesStore((state) => state.timezone);
  const openCount = markets.filter((market) => market.sessionState === "OPEN").length;
  const isReady = error === null && markets.length > 0;
  return (
    // Une liste de toutes les places : la page est bloquée pendant l'ouverture, la liste défile
    // seule (EXT-100) ; Échap et un clic à l'extérieur ferment
    <Popover.Root modal>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 text-sm text-text-muted hover:bg-surface-2 hover:text-text"
        >
          {error === null ? (
            <Landmark size={16} aria-hidden="true" />
          ) : (
            <TriangleAlert size={16} aria-hidden="true" />
          )}
          {/* Le nom lu contient le texte visible (WCAG 2.5.3) : « Marchés : 2/6 ouverts ». */}
          <span className="sr-only">Marchés :</span>{" "}
          {error !== null && <span className="sr-only">état indisponible</span>}
          {error === null && !isReady && <span className="sr-only">chargement</span>}
          {isReady && (
            <>
              {/* Sur un téléphone, l'icône seule : le nombre reste lu par les lecteurs d'écran */}
              <span className="font-numeric max-sm:sr-only">
                {String(openCount)}/{String(markets.length)}
              </span>{" "}
              <span className="sr-only lg:not-sr-only">ouverts</span>
            </>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 w-80 max-w-[calc(100vw-2rem)] max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <p className="font-semibold">Places de cotation</p>
          {error !== null && (
            <p className="mt-2 text-text-muted">
              L'état des marchés est indisponible pour le moment.
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-3">
            {markets.map((market) => (
              <li key={market.code} className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-2">
                  <span>{market.name}</span>
                  <SessionStateBadge state={market.sessionState} />
                </span>
                <span className="text-xs text-text-muted">
                  {SESSION_STATE_LABELS[market.nextSessionState]} le{" "}
                  {formatDateTime(market.nextChangeAt, timezone)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-text-muted">
            Heures affichées dans votre fuseau : {timezone}.
          </p>
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
