import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatNumber, formatRate } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { Card } from "@/shared/ui/Card";
import { TermLabel } from "@/shared/ui/TermLabel";

import { formatPrice } from "../utils/price-format";

interface Term {
  label: string;
  /** Terme du glossaire central qui l'explique (EXT-08). */
  code: GlossaryCode;
  value: string;
}

/** Caractéristiques propres à la classe d'actif, lues dans la fiche envoyée par le serveur. */
function termsOf(instrument: InstrumentDetail): Term[] {
  const common: Term[] = [
    { label: "Devise de cotation", code: "quote-currency", value: instrument.currency },
    { label: "Pas de cotation", code: "tick-size", value: instrument.tickSize },
  ];
  if (instrument.equity !== null) {
    return [{ label: "Secteur", code: "sector", value: instrument.equity.sector }, ...common];
  }
  if (instrument.bond !== null) {
    const bond = instrument.bond;
    return [
      { label: "Émetteur", code: "issuer", value: bond.issuer },
      { label: "Coupon annuel", code: "coupon", value: formatRate(bond.couponRate) },
      { label: "Échéance", code: "maturity", value: formatDate(bond.maturityDate) },
      { label: "Coupons par an", code: "coupon-frequency", value: String(bond.couponFrequency) },
      {
        label: "Prix exprimé pour un nominal de",
        code: "par-value",
        value: formatNumber(bond.faceValue, 0),
      },
      ...common,
    ];
  }
  if (instrument.currencyPair !== null) {
    return [
      {
        label: "Devise de base",
        code: "currency-pair",
        value: instrument.currencyPair.baseCurrency,
      },
      {
        label: "Devise de cotation",
        code: "quote-currency",
        value: instrument.currencyPair.quoteCurrency,
      },
      { label: "Pas de cotation", code: "tick-size", value: instrument.tickSize },
    ];
  }
  if (instrument.commodity !== null) {
    return [
      { label: "Unité", code: "commodity-unit", value: instrument.commodity.unit },
      ...common,
    ];
  }
  if (!instrument.isTradable) {
    return [
      { label: "Négociable", code: "stock-index", value: "Non : point de comparaison" },
      ...common,
    ];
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
            <dt className="text-sm text-text-muted">
              <TermLabel label={term.label} code={term.code} />
            </dt>
            <dd className="font-numeric text-text">{term.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-text-muted">
        <TermLabel label="Prix de départ" code="reference-price" /> :{" "}
        <span className="font-numeric text-text">
          {formatPrice(instrument.referencePrice.value, instrument.tickSize)} {instrument.currency}
        </span>{" "}
        au {formatDate(instrument.referencePrice.asOf)}. Source : {instrument.referencePrice.source}
        .
      </p>
      {instrument.bond?.isRepresentativeIssue === true && (
        <p className="mt-4 text-sm text-text-muted">
          Émission type : ses caractéristiques sont choisies pour l'apprentissage ; son prix suit la
          courbe des taux de sa devise.
        </p>
      )}
    </Card>
  );
}
