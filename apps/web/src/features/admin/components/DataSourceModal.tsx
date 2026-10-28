import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useEditDataSource } from "../hooks/useDataSources";

const sourceSchema = z.object({
  name: z.string().trim().min(1, "Indiquez le nom de la source.").max(200),
  url: z
    .string()
    .trim()
    .regex(/^(https?:\/\/\S+)?$/, "Un lien commence par https:// ou http://."),
  licence: z
    .string()
    .trim()
    .min(1, "Indiquez la licence ou les conditions d'utilisation.")
    .max(500),
});
type SourceValues = z.infer<typeof sourceSchema>;

/** Correction du nom, du lien et de la licence d'une source citée (ADM-02, règle d'or 6). */
export function DataSourceModal({ source }: { source: AdminDataSourceResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  const edit = useEditDataSource();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<SourceValues>({
    resolver: zodResolver(sourceSchema),
    defaultValues: { name: source.name, url: source.url ?? "", licence: source.licence },
  });
  const errors = form.formState.errors;

  const submit = form.handleSubmit((values) => {
    edit.mutate(
      {
        code: source.code,
        data: {
          name: values.name,
          url: values.url === "" ? null : values.url,
          licence: values.licence,
          version: source.version,
        },
      },
      {
        onSuccess: () => {
          notify({ tone: "success", title: "Source modifiée", description: values.name });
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
        edit.reset();
      }}
      title={`Modifier ${source.code}`}
      description="Citée sous chaque chiffre qui en vient. La date de récupération, elle, vient des imports et des collectes."
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<Pencil size={16} aria-hidden="true" />}
          aria-label={`Modifier ${source.code}`}
        >
          Modifier
        </Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField label="Nom" error={errors.name?.message} {...form.register("name")} />
        <TextField
          label="Lien (facultatif)"
          type="url"
          error={errors.url?.message}
          {...form.register("url")}
        />
        <TextField
          label="Licence ou conditions d'utilisation"
          error={errors.licence?.message}
          {...form.register("licence")}
        />
        {edit.isError && <ProblemNotice problem={toProblem(edit.error)} />}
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
          <Button type="submit" disabled={edit.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
