import {
  AlertTriangle,
  CalendarClock,
  Newspaper,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";

import type { RadarEventResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { type RadarIcon, radarLineOf } from "@/shared/lib/radar-text";

const ICONS: Record<RadarIcon, { Icon: LucideIcon; label: string; tone: string }> = {
  rise: { Icon: TrendingUp, label: "Hausse", tone: "bg-gain/15 text-gain-text" },
  fall: { Icon: TrendingDown, label: "Baisse", tone: "bg-loss/15 text-loss-text" },
  anomaly: { Icon: AlertTriangle, label: "Anomalie", tone: "bg-warning/15 text-warning-text" },
  risk: { Icon: ShieldAlert, label: "Risque", tone: "bg-loss/15 text-loss-text" },
  news: { Icon: Newspaper, label: "Actualité", tone: "bg-info/15 text-info-text" },
  agenda: { Icon: CalendarClock, label: "Agenda", tone: "bg-surface-2 text-text-muted" },
};

/**
 * Le Radar (EXT-243, B.4, signature du Command Center) : des événements triés par importance ; pour
 * chacun, ce qui s'est passé, pourquoi c'est important et l'actif ou le marché concerné. Le type
 * se lit à son icône et à son nom (lu par un lecteur d'écran), jamais à la seule couleur. Repris par
 * le centre des notifications.
 */
export function RadarList({ events, now }: { events: RadarEventResponse[]; now?: Date }) {
  return (
    <ul className="flex flex-col">
      {events.map((event, index) => {
        const line = radarLineOf(event, now);
        const { Icon, label, tone } = ICONS[line.icon];
        return (
          <li
            key={`${event.kind}-${event.subject}-${String(index)}`}
            className="border-t border-hairline first:border-t-0"
          >
            <Link
              to={line.to}
              className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-3 py-1 text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span
                className={classNames(
                  "flex size-6 items-center justify-center rounded-field",
                  tone,
                )}
              >
                <Icon size={14} aria-hidden="true" />
                <span className="sr-only">{label} :</span>
              </span>
              {/* Une ligne par fait, pour que le Radar tienne dans l'écran : un titre d'actualité
                  long est raccourci, son texte entier dans l'infobulle et dans le nom du lien
                  (data-truncatable, règle 1), le texte dans son cadre. L'actif suit le « pourquoi » : il ne recouvre rien */}
              <span className="min-w-0">
                <span
                  data-truncatable=""
                  title={line.what}
                  className="block truncate text-sm font-medium"
                >
                  {event.news === null ? (
                    <span>{line.what}</span>
                  ) : (
                    <cite className="not-italic" data-external-title="">
                      {line.what}
                    </cite>
                  )}
                </span>
                <span className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-text-muted">
                  <span data-truncatable="" title={line.why} className="min-w-0 truncate">
                    <span>{line.why}</span>
                  </span>
                  <span className="shrink-0 rounded-field border border-border px-1.5 font-numeric whitespace-nowrap">
                    {line.subject}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
