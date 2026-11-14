import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { displayNameSchema } from "@/features/auth/utils/schemas";
import {
  type AccountResponse,
  getGetMyProfileQueryKey,
  useRenameMe,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { TextField } from "@/shared/ui/TextField";

const renameSchema = z.object({ displayName: displayNameSchema });
type RenameValues = z.infer<typeof renameSchema>;

/**
 * Le pseudonyme (CTX-01), affiché à la place du nom. Les rôles, le type de compte et la date
 * d'inscription sont dans l'en-tête du profil (EXT-102).
 */
export function AccountCard({ account }: { account: AccountResponse }) {
  const queryClient = useQueryClient();
  const rename = useRenameMe({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() }),
    },
  });
  const form = useForm<RenameValues>({
    resolver: zodResolver(renameSchema),
    values: { displayName: account.displayName },
  });

  return (
    <Card title="Nom affiché" description="Votre pseudonyme remplace votre nom partout.">
      <form
        noValidate
        onSubmit={(event) =>
          void form.handleSubmit((values) => {
            rename.mutate({ data: values });
          })(event)
        }
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <TextField
          label="Pseudonyme"
          className="flex-1"
          error={form.formState.errors.displayName?.message}
          {...form.register("displayName")}
        />
        <Button type="submit" variant="secondary" disabled={rename.isPending}>
          Enregistrer le pseudonyme
        </Button>
      </form>
      {rename.isError && <ProblemNotice problem={toProblem(rename.error)} />}
      {rename.isSuccess && (
        <p role="status" className="mt-2 text-sm text-gain-text">
          Pseudonyme enregistré.
        </p>
      )}
    </Card>
  );
}
