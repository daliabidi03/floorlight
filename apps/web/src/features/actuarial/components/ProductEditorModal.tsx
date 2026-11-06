import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { ProductResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useProductChanges } from "../hooks/useProducts";
import {
  BRANCH_OPTIONS,
  CURRENCY_OPTIONS,
  EMPTY_PRODUCT,
  productSchema,
  type ProductValues,
  toProductRequest,
  valuesOf,
} from "../utils/product-form";

interface ProductEditorModalProps {
  /** Le produit modifié ; `null` : un nouveau produit. */
  product: ProductResponse | null;
  onClose: () => void;
}

/** Créer ou modifier un produit (ACT-00) : ce que le tarif, la marge et la simulation réutilisent. */
export function ProductEditorModal({ product, onClose }: ProductEditorModalProps) {
  const notify = useToastStore((state) => state.notify);
  const changes = useProductChanges(() => {
    notify({ tone: "success", title: "Produit enregistré" });
    onClose();
  });
  const form = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product === null ? EMPTY_PRODUCT : valuesOf(product),
  });
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) => {
    changes.save(toProductRequest(values), product?.id ?? null);
  });
  return (
    <Modal
      open
      isWide
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={product === null ? "Créer un produit" : `Modifier ${product.name}`}
      description="Ses conditions servent au tarif, à la marge et à la simulation de ruine."
    >
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <TextField
          label="Nom du produit"
          autoComplete="off"
          error={errors.name?.message}
          {...form.register("name")}
        />
        <SelectField label="Branche" options={BRANCH_OPTIONS} {...form.register("branch")} />
        <div className="md:col-span-2">
          <TextField
            label="Garanties"
            hint="Séparées par des virgules."
            autoComplete="off"
            error={errors.coverages?.message}
            {...form.register("coverages")}
          />
        </div>
        <TextField
          label="Franchise"
          inputMode="decimal"
          autoComplete="off"
          hint="Ce qui reste à la charge de l'assuré, par sinistre."
          error={errors.deductible?.message}
          {...form.register("deductible")}
        />
        <TextField
          label="Plafond"
          inputMode="decimal"
          autoComplete="off"
          hint="Indemnisation maximale par sinistre ; vide : sans plafond."
          error={errors.coverageLimit?.message}
          {...form.register("coverageLimit")}
        />
        <TextField
          label="Chargement de frais (%)"
          inputMode="decimal"
          autoComplete="off"
          error={errors.expenseLoading?.message}
          {...form.register("expenseLoading")}
        />
        <TextField
          label="Chargement de bénéfice (%)"
          inputMode="decimal"
          autoComplete="off"
          error={errors.profitLoading?.message}
          {...form.register("profitLoading")}
        />
        <SelectField label="Devise" options={CURRENCY_OPTIONS} {...form.register("currency")} />
        <div className="md:col-span-2 flex flex-col gap-3">
          {changes.problem !== null && <ProblemNotice problem={changes.problem} />}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" disabled={changes.isSaving}>
              {changes.isSaving ? "Enregistrement…" : "Enregistrer le produit"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
