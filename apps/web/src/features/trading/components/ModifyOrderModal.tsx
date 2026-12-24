import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type { OrderResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useModifyOrderAction } from "../hooks/useOrders";

interface ModifyValues {
  quantity: string;
  limitPrice: string;
  stopPrice: string;
}

/**
 * Modifier un ordre en attente (TRD-01) : nouvelle quantité totale, nouveaux cours. Refusé si
 * l'ordre a changé entre-temps (exécution partielle) : la version lue est envoyée.
 */
export function ModifyOrderModal({
  order,
  movedTo,
  onClose,
}: {
  order: OrderResponse;
  /** Cours choisi d'un clic sur le graphique (EXT-244) : la fenêtre s'ouvre déjà remplie. */
  movedTo?: string;
  onClose?: () => void;
}) {
  const [isOpen, setIsOpenState] = useState(movedTo !== undefined);
  const setIsOpen = (next: boolean) => {
    setIsOpenState(next);
    if (!next) {
      onClose?.();
    }
  };
  const moved = movedTo?.replace(".", ",");
  const modify = useModifyOrderAction();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<ModifyValues>({
    defaultValues: {
      quantity: order.quantity,
      limitPrice: order.limitPrice === null ? "" : (moved ?? order.limitPrice),
      stopPrice:
        order.limitPrice === null ? (moved ?? order.stopPrice ?? "") : (order.stopPrice ?? ""),
    },
  });
  const isStopEditable = order.stopPrice !== null && !order.isStopTriggered;

  const submit = form.handleSubmit((values) => {
    modify.mutate(
      {
        orderId: order.id,
        data: {
          quantity: normalizeDecimalInput(values.quantity),
          ...(order.limitPrice === null
            ? {}
            : { limitPrice: normalizeDecimalInput(values.limitPrice) }),
          ...(order.stopPrice === null
            ? {}
            : { stopPrice: normalizeDecimalInput(values.stopPrice) }),
          version: order.version,
        },
      },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Ordre modifié",
            description: `${order.symbol} : réévalué au prix du moment.`,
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
        modify.reset();
        form.reset();
      }}
      title={`Modifier l'ordre ${order.symbol}`}
      description="La quantité est le total de l'ordre, déjà exécuté compris."
      {...(movedTo === undefined
        ? {
            trigger: (
              <Button
                variant="secondary"
                size="sm"
                icon={<Pencil size={16} aria-hidden="true" />}
                aria-label={`Modifier l'ordre ${order.symbol}`}
              >
                <span className="sr-only">Modifier</span>
              </Button>
            ),
          }
        : {})}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Quantité totale"
          inputMode="decimal"
          autoComplete="off"
          {...form.register("quantity")}
        />
        {order.limitPrice !== null && (
          <TextField
            label="Cours limite"
            inputMode="decimal"
            autoComplete="off"
            {...form.register("limitPrice")}
          />
        )}
        {isStopEditable && (
          <TextField
            label="Seuil de déclenchement"
            inputMode="decimal"
            autoComplete="off"
            {...form.register("stopPrice")}
          />
        )}
        {modify.isError && <ProblemNotice problem={toProblem(modify.error)} />}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={modify.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
