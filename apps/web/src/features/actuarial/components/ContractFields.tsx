import type { ContractRequest, PricingVariableResponse } from "@/shared/lib/api/generated/risk-lab";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

/** `driver_age` côté serveur, `driverAge` dans le contrat envoyé. */
function contractKey(code: string): keyof ContractRequest {
  return code.replace(/_(\w)/g, (_, letter: string) =>
    letter.toUpperCase(),
  ) as keyof ContractRequest;
}

function isInBounds(variable: PricingVariableResponse, value: number): boolean {
  const { minimum, maximum } = variable;
  return (
    Number.isInteger(value) &&
    (minimum === null || value >= minimum) &&
    (maximum === null || value <= maximum)
  );
}

/** Chaque nombre dans ses bornes : le serveur le vérifie aussi. */
export function isContractValid(
  variables: PricingVariableResponse[],
  contract: ContractRequest,
): boolean {
  return variables.every(
    (variable) =>
      variable.options.length > 0 ||
      isInBounds(variable, Number(contract[contractKey(variable.code)])),
  );
}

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
            onChange={(event) => {
              onChange({ ...contract, [key]: Number(event.target.value) });
            }}
          />
        );
      })}
    </div>
  );
}
