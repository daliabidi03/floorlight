import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { formatNumber } from "@/shared/i18n/format";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { usePlatformPulse } from "../hooks/usePlatformPulse";

const NOT_MEASURED = "—";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-2.5 last:border-b-0">
      <dt className="text-text-muted">{label}</dt>
      {/* Largeur fixe, texte calé à gauche : une valeur qui change ne déplace rien */}
      <dd className="w-24 shrink-0 text-text">{value}</dd>
    </div>
  );
}

/**
 * La salle en ce moment (ouverture, ADR-015) : un tableau façon terminal, avec les places ouvertes
 * et le pouls mesuré par Prometheus, relu tant qu'il est à l'écran. Une mesure absente s'écrit «
 * — », jamais zéro.
 */
export function LiveStatusBoard() {
  const { ref, isVisible } = useChapterVisibility();
  const { places } = usePublicPlaces();
  const { pulse } = usePlatformPulse(true, isVisible);
  const openCount = places.filter((place) => place.sessionState === "OPEN").length;
  const upCount = pulse?.services.filter((service) => service.isUp).length ?? 0;
  return (
    <section
      ref={ref}
      aria-labelledby="live-board-title"
      className="rounded-card border border-border bg-surface-1 font-numeric text-sm"
    >
      <h2
        id="live-board-title"
        className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 text-xs tracking-widest text-text-muted uppercase"
      >
        <span>La salle, en ce moment</span>
        <span aria-hidden="true" className="flex items-center gap-1.5 text-accent-text">
          <span className="size-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
          live
        </span>
      </h2>
      <dl className="px-4 py-1">
        <Row
          label="Places ouvertes"
          value={
            places.length === 0 ? NOT_MEASURED : `${String(openCount)} / ${String(places.length)}`
          }
        />
        <Row
          label="Cotations reçues"
          value={
            pulse?.quotesPerSecond == null
              ? NOT_MEASURED
              : `${formatNumber(pulse.quotesPerSecond, 1)} / s`
          }
        />
        <Row
          label="Livraison, 95e centile"
          value={
            pulse?.quoteDeliveryP95Ms == null
              ? NOT_MEASURED
              : `${formatNumber(pulse.quoteDeliveryP95Ms, 0)} ms`
          }
        />
        <Row
          label="Services en ligne"
          value={
            pulse === null || pulse.services.length === 0
              ? NOT_MEASURED
              : `${String(upCount)} / ${String(pulse.services.length)}`
          }
        />
      </dl>
      <p className="border-t border-border px-4 py-2.5 text-xs text-text-muted">
        Mesures de Prometheus · détail au chapitre 07
      </p>
    </section>
  );
}
