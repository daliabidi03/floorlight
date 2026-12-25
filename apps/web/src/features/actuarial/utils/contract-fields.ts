import type { ContractRequest, PricingVariableResponse } from "@/shared/lib/api/generated/risk-lab";

/** `driver_age` côté serveur, `driverAge` dans le contrat envoyé. */
export function contractKey(code: string): keyof ContractRequest {
  return code.replace(/_(\w)/g, (_, letter: string) =>
    letter.toUpperCase(),
  ) as keyof ContractRequest;
}

export function isInBounds(variable: PricingVariableResponse, value: number): boolean {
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
