import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";

import { useRenamePortfolioAction } from "../hooks/usePortfolios";
import { MAX_PORTFOLIO_NAME_LENGTH } from "../utils/capital";

const renameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Donnez un nom au portefeuille.")
    .max(MAX_PORTFOLIO_NAME_LENGTH, `${String(MAX_PORTFOLIO_NAME_LENGTH)} caractères au plus.`),
});
type RenameValues = z.infer<typeof renameSchema>;

/** Changer le nom d'un portefeuille ; son contenu et son journal ne bougent pas. */
export function RenamePortfolioModal({ portfolio }: { portfolio: PortfolioResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  const rename = useRenamePortfolioAction();
  const form = useForm<RenameValues>({
    resolver: zodResolver(renameSchema),
    defaultValues: { name: portfolio.name },
  });

  const submit = form.handleSubmit(({ name }) => {
    rename.mutate(
      { portfolioId: portfolio.id, data: { name } },
      {
        onSuccess: () => {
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
        rename.reset();
        form.reset({ name: portfolio.name });
      }}
      title="Renommer le portefeuille"
      trigger={
        <Button variant="secondary" icon={<Pencil size={16} aria-hidden="true" />}>
          Renommer
        </Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Nouveau nom"
          autoComplete="off"
          error={form.formState.errors.name?.message}
          {...form.register("name")}
        />
        {rename.isError && <ProblemNotice problem={toProblem(rename.error)} />}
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
          <Button type="submit" disabled={rename.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
