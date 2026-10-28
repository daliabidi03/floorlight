import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { ProtectionResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useToastStore } from "@/shared/ui/toast-store";

import { useProtectAction, useRemoveProtectionAction } from "../hooks/useProtections";
import {
  EMPTY_PROTECTION,
  type ProtectionInputs,
  hasProtection,
  protectionProblems,
  protectionRequest,
} from "../utils/protection-form";
import { ProtectionFields } from "./ProtectionFields";

interface ProtectionModalProps {
  portfolioId: string;
  symbol: string;
  currency: string;
  protection: ProtectionResponse | undefined;
}

function inputsOf(protection: ProtectionResponse | undefined): ProtectionInputs {
  if (protection === undefined) {
    return EMPTY_PROTECTION;
  }
  return {
    stopLossPrice: protection.stopLossPrice ?? "",
    takeProfitPrice: protection.takeProfitPrice ?? "",
    trailingPercent:
      protection.trailingPercent === null ? "" : String(Number(protection.trailingPercent) * 100),
  };
}

/**
 * Protéger une position ouverte (RSK-03) : stop-loss, take-profit, stop suiveur. Un seuil franchi
 * vend toute la position au marché, automatiquement ; vous en êtes prévenu en direct.
 */
export function ProtectionModal({
  portfolioId,
  symbol,
  currency,
  protection,
}: ProtectionModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const protect = useProtectAction();
  const remove = useRemoveProtectionAction();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<ProtectionInputs>({ defaultValues: inputsOf(protection) });
  const values = useWatch({ control: form.control }) as ProtectionInputs;
  const problems = protectionProblems(values);
  const problem = protect.isError
    ? toProblem(protect.error)
    : remove.isError
      ? toProblem(remove.error)
      : null;

  const submit = form.handleSubmit((submitted) => {
    if (!hasProtection(submitted) || Object.keys(protectionProblems(submitted)).length > 0) {
      return;
    }
    protect.mutate(
      { data: { portfolioId, symbol, ...protectionRequest(submitted) } },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Position protégée",
            description: `${symbol} : la vente partira seule si un seuil est franchi.`,
          });
          setIsOpen(false);
        },
      },
    );
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        protect.reset();
        remove.reset();
        form.reset(inputsOf(protection));
      }}
      title={`Protéger la position ${symbol}`}
      description="Un seuil franchi vend toute la position au marché, automatiquement. Laissez vide ce que vous ne voulez pas."
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<ShieldCheck size={16} aria-hidden="true" />}
          aria-label={
            protection === undefined
              ? `Protéger la position ${symbol}`
              : `Modifier la protection de ${symbol}`
          }
        >
          {protection === undefined ? "Protéger" : "Modifier"}
        </Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <ProtectionFields
          register={(name) => form.register(name)}
          currency={currency}
          errors={problems}
        />
        {problem !== null && <ProblemNotice problem={problem} />}
        <div className="flex flex-wrap justify-end gap-3">
          {protection !== undefined && (
            <Button
              type="button"
              variant="danger"
              disabled={remove.isPending}
              onClick={() => {
                remove.mutate(
                  { protectionId: protection.id },
                  {
                    onSuccess: () => {
                      notify({
                        tone: "success",
                        title: "Protection retirée",
                        description: `${symbol} n'est plus protégée.`,
                      });
                      setIsOpen(false);
                    },
                  },
                );
              }}
            >
              Retirer la protection
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={protect.isPending || !hasProtection(values)}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
