import type {
  EquityProfile,
  InstrumentDetail,
  ReferencePriceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatNumber, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { Card } from "@/shared/ui/Card";
import { TermLabel } from "@/shared/ui/TermLabel";

import { formatPrice } from "../utils/price-format";
import { priceUnitOf } from "../utils/price-unit";

/**
 * Ce que la carte lit d'une fiche : celle de l'écran connecté, ou la fiche publique, sans prix de
 * départ quand son fournisseur est réservé (ADR-029 D3).
 */
type InstrumentTerms = Omit<InstrumentDetail, "referencePrice"> & {
  referencePrice: ReferencePriceResponse | null;
};

interface Term {
  label: string;
  /** Terme du glossaire central qui l'explique (EXT-08). */
  code: GlossaryCode;
  value: string;
}

/** Décimales d'un pas de cotation : 0,00001 pour une paire de devises. */
const TICK_SIZE_DIGITS = 8;

/** « 0.01 » de l'API s'écrit « 0,01 » (format fr-FR, relecture à 768 px, EXT-43). */
function tickSizeText(tickSize: string): string {
  return formatPlainNumber(tickSize, TICK_SIZE_DIGITS);
}

/** Caractéristiques propres à la classe d'actif, lues dans la fiche envoyée par le serveur. */
function termsOf(instrument: InstrumentTerms): Term[] {
  const common: Term[] = [
    { label: "Devise de cotation", code: "quote-currency", value: instrument.currency },
    { label: "Pas de cotation", code: "tick-size", value: tickSizeText(instrument.tickSize) },
  ];
  if (instrument.equity !== null) {
    const equity = instrument.equity;
    const terms: Term[] = [{ label: "Secteur", code: "sector", value: equity.sectorLabel }];
    if (equity.activity !== null) {
      terms.push({ label: "Activité", code: "sector", value: equity.activity });
    }
    if (equity.indexLists.length > 0) {
      terms.push({
        label: "Indices",
        code: "index-constituent",
        value: equity.indexLists.map((item) => item.name).join(", "),
      });
    }
    if (equity.isin !== null) {
      terms.push({ label: "Code ISIN", code: "isin", value: equity.isin });
    }
    if (equity.lei !== null) {
      terms.push({ label: "LEI", code: "lei", value: equity.lei });
    }
    return [...terms, ...common];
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
      { label: "Pas de cotation", code: "tick-size", value: tickSizeText(instrument.tickSize) },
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

/**
 * D'où viennent le secteur, les indices et les identifiants : le classement de la liste (GICS,
 * ICB…) ou celui de Floorlight, la page de chaque liste de constituants, Wikidata (ADR-016).
 */
function EquitySources({ equity }: { equity: EquityProfile }) {
  return (
    <p className="mt-4 text-sm text-text-muted">
      Secteur commun (11 secteurs GICS)
      {equity.sectorSource === null ? "" : `, d'après : ${equity.sectorSource}`}.
      {equity.indexLists.length > 0 && (
        <>
          {" "}
          Listes des constituants :{" "}
          {equity.indexLists.map((item, index) => (
            <span key={item.code}>
              {index > 0 && ", "}
              <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                {item.name}
              </a>
            </span>
          ))}{" "}
          (Wikipédia, CC BY-SA 4.0).
        </>
      )}
      {(equity.isin !== null || equity.lei !== null) && (
        <>
          {" "}
          Code ISIN et LEI :{" "}
          <a
            href="https://www.wikidata.org/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Wikidata
          </a>{" "}
          (CC0).
        </>
      )}
    </p>
  );
}

/** Fiche d'identité de l'instrument (TRD-01, ANA-02 pour les données fondamentales en tranche 5). */
export function InstrumentTermsCard({ instrument }: { instrument: InstrumentTerms }) {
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
      {/* Absent de la fiche publique quand il vient d'un fournisseur réservé (ADR-029 D3) */}
      {instrument.referencePrice !== null && (
        <p className="mt-4 text-sm text-text-muted">
          <TermLabel label="Prix de départ" code="reference-price" /> :{" "}
          <span className="font-numeric text-text">
            {formatPrice(instrument.referencePrice.value, instrument.tickSize)}{" "}
            {priceUnitOf(instrument)}
          </span>{" "}
          au {formatDate(instrument.referencePrice.asOf)}. Source :{" "}
          {instrument.referencePrice.source}.
        </p>
      )}
      {instrument.equity !== null && <EquitySources equity={instrument.equity} />}
      {instrument.bond?.isRepresentativeIssue === true && (
        <p className="mt-4 text-sm text-text-muted">
          Émission type : ses caractéristiques sont choisies pour l'apprentissage ; son prix suit la
          courbe des taux de sa devise.
        </p>
      )}
    </Card>
  );
}
