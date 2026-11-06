import { useState } from "react";

import type {
  ContractRequest,
  PricingModelResponse,
  PricingVariableResponse,
  ProductResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useQuote } from "../hooks/usePricing";
import { DEFAULT_CONTRACT } from "../utils/pricing-text";
import { QuoteResult } from "./QuoteResult";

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

interface PremiumCalculatorProps {
  models: PricingModelResponse[];
  products: ProductResponse[];
  variables: PricingVariableResponse[];
}

/** Le calculateur de prime pour un profil d'assuré, expliqué par XAI (ACT-01). */
export function PremiumCalculator({ models, products, variables }: PremiumCalculatorProps) {
  const active = products.filter((product) => !product.isArchived);
  const [modelId, setModelId] = useState(models[0]?.id ?? "");
  const [productId, setProductId] = useState(active[0]?.id ?? "");
  const [contract, setContract] = useState<ContractRequest>(DEFAULT_CONTRACT);
  const { compute, quote, isComputing, problem } = useQuote();
  const canCompute =
    modelId !== "" &&
    productId !== "" &&
    !isComputing &&
    variables.every(
      (variable) =>
        variable.options.length > 0 ||
        isInBounds(variable, Number(contract[contractKey(variable.code)])),
    );
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Calculer une prime"
        description="Choisissez un tarif, un produit automobile en euros, et décrivez le contrat."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            compute(modelId, { productId, contract });
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SelectField
              label="Tarif"
              value={modelId}
              onChange={(event) => {
                setModelId(event.target.value);
              }}
              options={models.map((model) => ({ value: model.id, label: model.name }))}
            />
            <SelectField
              label="Produit"
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
              }}
              options={active.map((product) => ({ value: product.id, label: product.name }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {variables.map((variable) => {
              const key = contractKey(variable.code);
              return variable.options.length > 0 ? (
                <SelectField
                  key={variable.code}
                  label={variable.label}
                  value={String(contract[key])}
                  onChange={(event) => {
                    setContract({ ...contract, [key]: event.target.value });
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
                    setContract({ ...contract, [key]: Number(event.target.value) });
                  }}
                />
              );
            })}
          </div>
          <div>
            <Button type="submit" disabled={!canCompute}>
              {isComputing ? "Calcul…" : "Calculer la prime"}
            </Button>
          </div>
          {problem !== null && (
            <Notice tone="error" title="Prime non calculée">
              {problem.detail}
            </Notice>
          )}
        </form>
      </Card>
      {quote !== null && <QuoteResult quote={quote} />}
    </div>
  );
}
