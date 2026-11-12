import { useState } from "react";

import { InstrumentChoice } from "@/features/strategies/components/InstrumentChoice";
import { formatRate } from "@/shared/i18n/format";
import type {
  OptionStrategyShapeResponse,
  StrategyKind,
} from "@/shared/lib/api/generated/market-engine";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  MAX_QUANTITY,
  MIN_QUANTITY,
  type OptionSettings,
  withMoneyness,
  withStrategy,
} from "../utils/option-settings";
import { MATURITY_CHOICES } from "../utils/option-text";
import { MarketValueOverride } from "./MarketValueOverride";

/** Prix d'exercice de 50 % à 150 % du cours, par pas de 1 %. */
const MONEYNESS_MIN = 0.5;
const MONEYNESS_MAX = 1.5;
const MONEYNESS_STEP = 0.01;
const VOLATILITY = { min: 0.05, max: 1.5, step: 0.01 };
const RATE = { min: -0.02, max: 0.15, step: 0.0025 };
/** Départ des curseurs tant que le marché n'a rien donné (premier calcul refusé). */
const VOLATILITY_START = 0.25;
const RATE_START = 0.03;

/** Ce que le marché donne au modèle, pour placer les curseurs (connu après le premier calcul). */
export interface MarketContext {
  historicalVolatility: number | null;
  publishedRate: number | null;
}

interface OptionSettingsFormProps {
  settings: OptionSettings;
  strategies: OptionStrategyShapeResponse[];
  market: MarketContext | null;
  onChange: (settings: OptionSettings) => void;
}

function strikeLabel(count: number, index: number): string {
  if (count === 1) {
    return "Prix d'exercice";
  }
  return index === 0 ? "Prix d'exercice bas" : "Prix d'exercice haut";
}

/**
 * Réglages du laboratoire des options (FOR-04) : l'action, la stratégie, ses prix d'exercice en
 * part du cours, l'échéance et le nombre d'actions ; la volatilité et le taux du marché peuvent
 * être remplacés, pour voir leur effet sur les primes. Chaque changement relance le calcul.
 */
export function OptionSettingsForm({
  settings,
  strategies,
  market,
  onChange,
}: OptionSettingsFormProps) {
  const [quantityText, setQuantityText] = useState(String(settings.quantity));
  const shape = strategies.find((candidate) => candidate.kind === settings.strategy);
  const quantity = Number(quantityText);
  const isQuantityValid =
    Number.isInteger(quantity) && quantity >= MIN_QUANTITY && quantity <= MAX_QUANTITY;
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <InstrumentChoice
          symbol={settings.symbol}
          onChoose={(symbol) => {
            onChange({ ...settings, symbol });
          }}
          assetClasses={["EQUITY"]}
          label="Action sous-jacente"
          searchTitle="Choisir l'action sous-jacente"
          emptyMessage="Aucune action ne correspond. Essayez un symbole (KO) ou un nom."
        />
        <div className="flex flex-col gap-1">
          <SelectField
            label="Stratégie"
            glossaryCode="call-option"
            value={settings.strategy}
            options={strategies.map((candidate) => ({
              value: candidate.kind,
              label: candidate.name,
            }))}
            onChange={(event) => {
              const chosen = strategies.find(
                (candidate) => candidate.kind === (event.target.value as StrategyKind),
              );
              if (chosen !== undefined) {
                onChange(withStrategy(settings, chosen));
              }
            }}
          />
          {shape !== undefined && (
            <p data-audit-content="" className="text-sm text-text-muted">
              {shape.summary}
            </p>
          )}
        </div>
        <SegmentedControl
          label="Échéance"
          value={String(settings.days)}
          options={MATURITY_CHOICES.map((choice) => ({
            value: String(choice.value),
            label: choice.label,
          }))}
          onChange={(days) => {
            onChange({ ...settings, days: Number(days) });
          }}
        />
        <TextField
          label="Nombre d'actions"
          type="number"
          inputMode="numeric"
          min={MIN_QUANTITY}
          max={MAX_QUANTITY}
          step={1}
          value={quantityText}
          hint="Une option porte sur une action ; un contrat standard, sur 100."
          error={
            isQuantityValid
              ? undefined
              : `Un nombre entier d'actions, de ${String(MIN_QUANTITY)} à 100 000.`
          }
          onChange={(event) => {
            setQuantityText(event.target.value);
            const typed = Number(event.target.value);
            if (Number.isInteger(typed) && typed >= MIN_QUANTITY && typed <= MAX_QUANTITY) {
              onChange({ ...settings, quantity: typed });
            }
          }}
        />
      </div>
      <div className="flex flex-col gap-5">
        {settings.moneyness.map((moneyness, index) => (
          <RangeField
            key={`${settings.strategy}-${String(index)}`}
            label={strikeLabel(settings.moneyness.length, index)}
            value={moneyness}
            min={MONEYNESS_MIN}
            max={MONEYNESS_MAX}
            step={MONEYNESS_STEP}
            valueText={`${formatRate(moneyness, 0)} du cours`}
            onChange={(value) => {
              onChange(withMoneyness(settings, index, value, MONEYNESS_STEP));
            }}
          />
        ))}
        <MarketValueOverride
          checkboxLabel="Choisir ma volatilité"
          sliderLabel="Volatilité annuelle"
          value={settings.volatility}
          marketValue={market?.historicalVolatility ?? VOLATILITY_START}
          {...VOLATILITY}
          formatValue={(value) => formatRate(value, 0)}
          onChange={(volatility) => {
            onChange({ ...settings, volatility });
          }}
        />
        <MarketValueOverride
          checkboxLabel="Taux personnalisé"
          sliderLabel="Taux sans risque annuel"
          value={settings.annualRate}
          marketValue={market?.publishedRate ?? RATE_START}
          {...RATE}
          formatValue={(value) => formatRate(value, 2)}
          onChange={(annualRate) => {
            onChange({ ...settings, annualRate });
          }}
        />
      </div>
    </div>
  );
}
