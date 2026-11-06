import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { AiDatasetResponse } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useDatasetUsage } from "../hooks/useAiDatasets";

const MIN_REASON_LENGTH = 10;

const usageSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(MIN_REASON_LENGTH, `Dites pourquoi, en ${String(MIN_REASON_LENGTH)} caractères au moins.`)
    .max(300),
});
type UsageValues = z.infer<typeof usageSchema>;

/**
 * Écarter un jeu des prochains entraînements, ou le reprendre (ADM-04). La raison est obligatoire :
 * elle va au journal d'audit et reste affichée.
 */
export function DatasetUsageModal({ dataset }: { dataset: AiDatasetResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  const usage = useDatasetUsage();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<UsageValues>({
    resolver: zodResolver(usageSchema),
    defaultValues: { reason: "" },
  });
  const isExcluded = dataset.state === "EXCLUDED";
  const verb = isExcluded ? "Reprendre" : "Écarter";

  const submit = form.handleSubmit((values) => {
    usage.mutate(
      { code: dataset.code, data: { isUsed: isExcluded, reason: values.reason } },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: isExcluded ? "Jeu repris" : "Jeu écarté",
            description: dataset.name,
          });
          form.reset();
          setIsOpen(false);
        },
      },
    );
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        usage.reset();
      }}
      title={`${verb} : ${dataset.name}`}
      description={
        isExcluded
          ? "Les prochains entraînements le liront de nouveau. Les modèles déjà appris ne changent pas."
          : "Les prochains entraînements ne le liront plus. Les modèles déjà appris ne changent pas."
      }
      trigger={
        <Button variant="secondary" size="sm" aria-label={`${verb} ${dataset.name}`}>
          {verb}
        </Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Raison de cette décision"
          error={form.formState.errors.reason?.message}
          {...form.register("reason")}
        />
        {usage.isError && <ProblemNotice problem={toProblem(usage.error)} />}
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
          <Button type="submit" disabled={usage.isPending}>
            {verb}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
