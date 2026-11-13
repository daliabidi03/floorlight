import type { PlatformPulseResponse } from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { KpiCard } from "@/shared/ui/KpiCard";

const NOT_MEASURED = "pas encore mesuré";

function milliseconds(value: number | null): string {
  return value === null ? NOT_MEASURED : `${formatNumber(value, 0)} ms`;
}

/**
 * Les mesures du pouls de la plateforme (ADR-015 D5), telles que Prometheus les donne : une mesure
 * absente reste « pas encore mesuré », jamais zéro.
 */
export function PulseMeasures({ pulse }: { pulse: PlatformPulseResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const upCount = pulse.services.filter((service) => service.isUp).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <KpiCard
          label="Cotations reçues par seconde"
          value={
            pulse.quotesPerSecond === null ? NOT_MEASURED : formatNumber(pulse.quotesPerSecond, 1)
          }
        />
        <KpiCard
          label="Cotation livrée au navigateur (95e centile)"
          value={milliseconds(pulse.quoteDeliveryP95Ms)}
        />
        <KpiCard label="Réponse de l'API (95e centile)" value={milliseconds(pulse.apiP95Ms)} />
        <KpiCard
          label="Services en ligne"
          value={
            pulse.services.length === 0
              ? NOT_MEASURED
              : `${String(upCount)} sur ${String(pulse.services.length)}`
          }
        />
      </div>
      <p className="text-xs text-text-muted">
        Mesuré par {pulse.source} à {formatTime(new Date(pulse.measuredAt), timezone)}, sur la
        dernière minute (cotations) et les 5 dernières minutes (délais) ; relu toutes les 5
        secondes. Objectif de l'API : moins de 300 ms au 95e centile.
      </p>
      <ul aria-label="État des services" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {pulse.services.map((service) => (
          <li key={service.name} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={
                service.isUp
                  ? "size-2.5 rounded-full bg-gain"
                  : "size-2.5 rounded-full border-2 border-loss"
              }
            />
            <span className="font-numeric">{service.name}</span>
            <span className="text-text-muted">{service.isUp ? "en ligne" : "hors ligne"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
