import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { displayNameSchema } from "@/features/auth/utils/schemas";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useUserActions } from "../hooks/useUserActions";

const renameSchema = z.object({ displayName: displayNameSchema });
type RenameValues = z.infer<typeof renameSchema>;

/**
 * Le pseudonyme d'un compte, modifiable par l'administrateur (EXT-27). L'adresse e-mail ne se modifie
 * pas : c'est l'identité de connexion (ADR-044 D2).
 */
export function RenameUserForm({ userId, displayName }: { userId: string; displayName: string }) {
  const { rename } = useUserActions();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<RenameValues>({
    resolver: zodResolver(renameSchema),
    defaultValues: { displayName },
  });
  const submit = form.handleSubmit((values) => {
    rename.mutate(
      { userId, data: values },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Pseudonyme enregistré",
            description: values.displayName,
          });
          form.reset(values);
        },
      },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-2">
      <TextField
        label="Pseudonyme"
        hint="Visible dans les classements et le journal. L'adresse e-mail ne se modifie pas."
        error={form.formState.errors.displayName?.message}
        {...form.register("displayName")}
      />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={!form.formState.isDirty || rename.isPending}
      >
        Enregistrer le pseudonyme
      </Button>
    </form>
  );
}
