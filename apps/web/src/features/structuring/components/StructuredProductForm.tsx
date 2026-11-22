import { type SyntheticEvent, useState } from "react";

import type {
  StructuredKind,
  StructuredValuationRequest,
} from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TextField } from "@/shared/ui/TextField";

const KINDS: { value: StructuredKind; label: string }[] = [
  { value: "CAPITAL_PROTECTED", label: "Capital garanti" },
  { value: "REVERSE_CONVERTIBLE", label: "Reverse convertible" },
];
const MIN_DAYS = 30;
const MAX_DAYS = 1825;

function numberOf(text: string): number {
  return Number(text.trim().replace(",", "."));
}

/** Les réglages d'un produit structuré : sa forme, son sous-jacent, sa durée, son nominal, la marge. */
export function StructuredProductForm({
  isValuing,
  onValue,
}: {
  isValuing: boolean;
  onValue: (request: StructuredValuationRequest) => void;
}) {
  const [kind, setKind] = useState<StructuredKind>("CAPITAL_PROTECTED");
  const [symbol, setSymbol] = useState("AAPL");
  const [days, setDays] = useState("365");
  const [notional, setNotional] = useState("10000");
  const [margin, setMargin] = useState("0");
  const daysValue = numberOf(days);
  const isDaysValid = Number.isInteger(daysValue) && daysValue >= MIN_DAYS && daysValue <= MAX_DAYS;
  const isValid =
    symbol.trim() !== "" && isDaysValid && numberOf(notional) > 0 && numberOf(margin) >= 0;
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onValue({
      kind,
      symbol: symbol.trim().toUpperCase(),
      days: daysValue,
      notional: numberOf(notional),
      issuerMargin: numberOf(margin),
    });
  };
  return (
    <form onSubmit={submit} className="@container flex flex-col gap-4" noValidate>
      <SegmentedControl<StructuredKind>
        label="Produit"
        value={kind}
        onChange={setKind}
        options={KINDS}
      />
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @3xl:grid-cols-4">
        <TextField
          label="Sous-jacent"
          value={symbol}
          maxLength={20}
          autoCapitalize="characters"
          onChange={(event) => {
            setSymbol(event.target.value);
          }}
        />
        <TextField
          label="Durée (jours)"
          inputMode="numeric"
          value={days}
          error={isDaysValid ? undefined : "De 30 à 1 825 jours."}
          onChange={(event) => {
            setDays(event.target.value);
          }}
        />
        <TextField
          label="Nominal"
          inputMode="decimal"
          value={notional}
          onChange={(event) => {
            setNotional(event.target.value);
          }}
        />
        <TextField
          label="Marge de l'émetteur"
          inputMode="decimal"
          value={margin}
          onChange={(event) => {
            setMargin(event.target.value);
          }}
        />
      </div>
      <Button type="submit" className="self-start" disabled={!isValid || isValuing}>
        Valoriser
      </Button>
    </form>
  );
}
