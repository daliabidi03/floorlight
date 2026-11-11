import { CalendarDays, Newspaper } from "lucide-react";

import { formatDate, formatDateTime, formatPercent } from "@/shared/i18n/format";
import type { MarketAnomalyResponse } from "@/shared/lib/api/generated/ai-service";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { usePriceMoveContext } from "../hooks/usePriceMoveContext";
import { distanceText } from "../utils/price-move";

interface PriceMoveModalProps {
  symbol: string;
  anomaly: MarketAnomalyResponse;
  onClose: () => void;
}

/**
 * « Pourquoi ce prix bouge ? » (EXT-10) : les détecteurs disent que la séance sort de l'ordinaire ;
 * ce panneau dit ce qui s'est passé autour, avec sa source, son heure et sa distance. Il ne désigne
 * jamais de cause.
 */
const MODEL_REASONS = 3;

export function PriceMoveModal({ symbol, anomaly, onClose }: PriceMoveModalProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { context, problem, retry } = usePriceMoveContext(symbol, anomaly.day);
  // SHAP : une contribution négative pousse la séance vers l'anomalie
  const modelReasons = [...anomaly.contributions]
    .sort((first, second) => first.contribution - second.contribution)
    .slice(0, MODEL_REASONS);
  return (
    <Modal
      open
      isWide
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={`Pourquoi ${symbol} a bougé le ${formatDate(anomaly.day)} ?`}
      description={`Variation de ${formatPercent(anomaly.change)} sur la séance. ${anomaly.sentence}`}
    >
      <div className="flex flex-col gap-5">
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {context === null && problem === null && <Skeleton className="h-40 w-full" />}
        {context !== null && (
          <>
            <TakeawayLine>{context.sentence}</TakeawayLine>
            {modelReasons.length > 0 && (
              <section aria-label="Ce que le modèle a vu" className="flex flex-col gap-2">
                <div className="flex items-center gap-1">
                  <h3 className="text-sm font-medium text-text">Ce que le modèle a vu</h3>
                  <InfoBubble code="model-features" label="Ce que le modèle a vu" />
                </div>
                <ul className="flex flex-col gap-1">
                  {modelReasons.map((item) => (
                    <li key={item.feature} className="text-sm text-text">
                      {item.label}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {context.events.length > 0 && (
              <section aria-label="Calendrier économique" className="flex flex-col gap-2">
                <div className="flex items-center gap-1">
                  <h3 className="flex items-center gap-2 text-sm font-medium text-text">
                    <CalendarDays size={16} aria-hidden="true" />
                    Calendrier économique
                  </h3>
                  <InfoBubble code="economic-calendar" label="Calendrier économique" />
                </div>
                <ul className="flex flex-col gap-2">
                  {context.events.map((event) => (
                    <li key={`${event.source}-${event.title}`} className="text-sm text-text">
                      {event.title}
                      <span className="block text-text-muted">
                        {event.source}, zone {event.zone},{" "}
                        {event.startsAt === null
                          ? formatDate(event.day)
                          : formatDateTime(event.startsAt, timezone)}
                        , {distanceText(event.dayDistance)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {context.articles.length > 0 && (
              <section aria-label="Actualités" className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 text-sm font-medium text-text">
                  <Newspaper size={16} aria-hidden="true" />
                  Actualités
                </h3>
                <ul className="flex flex-col gap-2">
                  {context.articles.map((article) => (
                    <li key={article.link} className="text-sm text-text">
                      <a href={article.link} target="_blank" rel="noreferrer" className="underline">
                        {article.title}
                      </a>
                      <span className="block text-text-muted">
                        {article.attribution}, {formatDateTime(article.publishedAt, timezone)},{" "}
                        {distanceText(article.dayDistance)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p role="note" className="text-sm font-medium text-warning-text">
              {context.warning}
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
