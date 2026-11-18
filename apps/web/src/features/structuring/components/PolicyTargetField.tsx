import { ASSET_CLASS_LABELS, SECTOR_LABELS, ZONE_LABELS } from "@/features/markets/utils/labels";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import type { PolicyRuleKind } from "../utils/structuring-text";

const LIMITED_CLASSES = ["EQUITY", "BOND", "COMMODITY", "FOREX"] as const;

/** Les cibles possibles d'une règle à liste : secteurs, zones, classes ; vide = la règle générale. */
const TARGETS: Partial<Record<PolicyRuleKind, { value: string; label: string }[]>> = {
  MAX_SECTOR_WEIGHT: [
    { value: "", label: "Chaque secteur" },
    ...Object.entries(SECTOR_LABELS).map(([value, label]) => ({ value, label })),
  ],
  MAX_ZONE_WEIGHT: [
    { value: "", label: "Chaque zone" },
    ...Object.entries(ZONE_LABELS).map(([value, label]) => ({ value, label })),
  ],
  MAX_ASSET_CLASS_WEIGHT: [
    { value: "", label: "Chaque classe" },
    ...LIMITED_CLASSES.map((value) => ({ value, label: ASSET_CLASS_LABELS[value].plural })),
  ],
};

/**
 * La cible d'une règle : une liste pour un secteur, une zone ou une classe (les codes que le serveur
 * connaît, avec leur nom) ; un symbole ou une devise saisis sinon. Vide : la règle vaut pour tous.
 */
export function PolicyTargetField({
  kind,
  value,
  onChange,
}: {
  kind: PolicyRuleKind;
  value: string;
  onChange: (value: string) => void;
}) {
  const options = TARGETS[kind];
  if (options !== undefined) {
    return (
      <SelectField
        label="Cible"
        options={options}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    );
  }
  return (
    <TextField
      label="Cible"
      placeholder={kind === "MAX_CURRENCY_WEIGHT" ? "Toutes, ou ex. USD" : "Toutes, ou ex. AAPL"}
      value={value}
      maxLength={kind === "MAX_CURRENCY_WEIGHT" ? 3 : 20}
      autoCapitalize="characters"
      onChange={(event) => {
        onChange(event.target.value.toUpperCase());
      }}
    />
  );
}
