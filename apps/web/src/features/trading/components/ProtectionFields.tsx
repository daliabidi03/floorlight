import type { UseFormRegisterReturn } from "react-hook-form";

import { TextField } from "@/shared/ui/TextField";

import type { ProtectionInputs } from "../utils/protection-form";

interface ProtectionFieldsProps {
  /** Branche un champ au formulaire qui l'accueille (ticket d'ordre ou fenêtre de protection). */
  register: (name: keyof ProtectionInputs) => UseFormRegisterReturn;
  currency: string;
  errors: Partial<Record<keyof ProtectionInputs, string>>;
}

/** Les trois seuils d'une protection (RSK-03), chacun facultatif, avec sa bulle « C'est quoi ? ». */
export function ProtectionFields({ register, currency, errors }: ProtectionFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <TextField
        label={`Stop-loss (${currency})`}
        glossaryCode="stop-loss"
        inputMode="decimal"
        autoComplete="off"
        hint="Vendre si le cours descend ici"
        error={errors.stopLossPrice}
        {...register("stopLossPrice")}
      />
      <TextField
        label={`Take-profit (${currency})`}
        glossaryCode="take-profit"
        inputMode="decimal"
        autoComplete="off"
        hint="Vendre si le cours monte ici"
        error={errors.takeProfitPrice}
        {...register("takeProfitPrice")}
      />
      <TextField
        label="Stop suiveur (%)"
        glossaryCode="trailing-stop"
        inputMode="decimal"
        autoComplete="off"
        hint="Sous le plus haut, de 0,1 à 50"
        error={errors.trailingPercent}
        {...register("trailingPercent")}
      />
    </div>
  );
}
