import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatNumber, formatRate } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";

interface Term {
  label: string;
  value: string;
}

/** Caractéristiques propres à la classe d'actif, lues dans la fiche envoyée par le serveur. */
function termsOf(instrument: InstrumentDetail): Term[] {
  const common: Term[] = [
    { label: "Devise de cotation", value: instrument.currency },
    { label: "Pas de cotation", value: instrument.tickSize },
  ];
  if (instrument.equity !== null) {
    return [{ label: "Secteur", value: instrument.equity.sector }, ...common];
  }
  if (instrument.bond !== null) {
    const bond = instrument.bond;
    return [
      { label: "Émetteur", value: bond.issuer },
      { label: "Coupon annuel", value: formatRate(bond.couponRate) },
      { label: "Échéance", value: formatDate(bond.maturityDate) },
      { label: "Coupons par an", value: String(bond.couponFrequency) },
      { label: "Prix exprimé pour un nominal de", value: formatNumber(bond.faceValue, 0) },
      ...common,
    ];
  }
  if (instrument.currencyPair !== null) {
    return [
      { label: "Devise de base", value: instrument.currencyPair.baseCurrency },
      { label: "Devise de cotation", value: instrument.currencyPair.quoteCurrency },
      { label: "Pas de cotation", value: instrument.tickSize },
    ];
  }
  if (instrument.commodity !== null) {
    return [{ label: "Unité", value: instrument.commodity.unit }, ...common];
  }
  return common;
}

/** Fiche d'identité de l'instrument (TRD-01, ANA-02 pour les données fondamentales en tranche 5). */
export function InstrumentTermsCard({ instrument }: { instrument: InstrumentDetail }) {
  return (
    <Card title="Caractéristiques" description={instrument.description}>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {termsOf(instrument).map((term) => (
          <div key={term.label} className="flex min-w-0 flex-col">
            <dt className="text-sm text-text-muted">{term.label}</dt>
            <dd className="font-numeric text-text">{term.value}</dd>
          </div>
        ))}
      </dl>
      {instrument.bond?.isRepresentativeIssue === true && (
        <p className="mt-4 text-sm text-text-muted">
          Émission type : ses caractéristiques sont choisies pour l'apprentissage ; son prix suit la
          courbe des taux de sa devise.
        </p>
      )}
    </Card>
  );
}
