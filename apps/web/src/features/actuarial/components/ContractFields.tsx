import type { ContractRequest, PricingVariableResponse } from "@/shared/lib/api/generated/risk-lab";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { contractKey, isInBounds } from "../utils/contract-fields";

interface ContractFieldsProps {
  variables: PricingVariableResponse[];
  contract: ContractRequest;
  onChange: (contract: ContractRequest) => void;
}

/** Le profil d'un assuré et de son véhicule : une valeur pour chaque variable. */
export function ContractFields({ variables, contract, onChange }: ContractFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {variables.map((variable) => {
        const key = contractKey(variable.code);
        return variable.options.length > 0 ? (
          <SelectField
            key={variable.code}
            label={variable.label}
            value={String(contract[key])}
            onChange={(event) => {
              onChange({ ...contract, [key]: event.target.value });
            }}
            options={variable.options}
          />
        ) : (
          <TextField
            key={variable.code}
            label={variable.label}
            inputMode="numeric"
            value={String(contract[key])}
            hint={`De ${String(variable.minimum)} à ${String(variable.maximum)}`}
            error={
              isInBounds(variable, Number(contract[key]))
                ? undefined
                : "Saisissez un nombre entier dans cette plage."
            }
            onChange={(event) => {
              onChange({ ...contract, [key]: Number(event.target.value) });
            }}
          />
        );
      })}
    </div>
  );
}
