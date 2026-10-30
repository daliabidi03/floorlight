import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { ROLE_LABELS } from "@/features/auth/utils/roles";
import { displayNameSchema } from "@/features/auth/utils/schemas";
import {
  type AccountResponse,
  getGetMyProfileQueryKey,
  useRenameMe,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TextField } from "@/shared/ui/TextField";

const renameSchema = z.object({ displayName: displayNameSchema });
type RenameValues = z.infer<typeof renameSchema>;

/** Identité du compte : pseudonyme modifiable, e-mail, type de compte, rôles (CTX-01). */
export function AccountCard({ account }: { account: AccountResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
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
    <Card title="Mon compte" description="Votre pseudonyme est affiché à la place de votre nom.">
      <dl className="mb-6 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-text-muted">Adresse e-mail</dt>
          <dd className="break-all">{account.email}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Type de compte</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {account.accountType === "COLLABORATOR" ? "Collaborateur" : "Client"}
            {account.isDemo && <DataBadge kind="demo" />}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Rôles</dt>
          <dd>{account.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ")}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Inscrit le</dt>
          <dd className="font-numeric">{formatDateTime(account.createdAt, timezone)}</dd>
        </div>
      </dl>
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
