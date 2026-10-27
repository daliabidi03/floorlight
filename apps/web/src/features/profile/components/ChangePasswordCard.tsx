import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { newPasswordSchema, PASSWORD_HINT } from "@/features/auth/utils/schemas";
import { useChangeMyPassword } from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { useSessionStore } from "@/shared/lib/session-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { PasswordField } from "@/shared/ui/PasswordField";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "Le mot de passe actuel est obligatoire." }),
    newPassword: newPasswordSchema,
    confirmation: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmation, {
    error: "Les deux mots de passe sont différents.",
    path: ["confirmation"],
  });
type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

/** Changement du mot de passe (SEC-01) : les autres sessions sont fermées, celle-ci est renouvelée. */
export function ChangePasswordCard() {
  const startSession = useSessionStore((state) => state.startSession);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const change = useChangeMyPassword();
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmation: "" },
  });

  const onSubmit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    setProblem(null);
    try {
      const response = successOf(
        await change.mutateAsync({ data: { currentPassword, newPassword } }),
      );
      startSession(response.data.accessToken);
      form.reset();
    } catch (error) {
      setProblem(toProblem(error));
    }
  });

  return (
    <Card
      title="Mot de passe"
      description="Après le changement, vos sessions sur les autres appareils sont fermées."
    >
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        <PasswordField
          label="Mot de passe actuel"
          autoComplete="current-password"
          error={form.formState.errors.currentPassword?.message}
          {...form.register("currentPassword")}
        />
        <PasswordField
          label="Nouveau mot de passe"
          autoComplete="new-password"
          hint={PASSWORD_HINT}
          error={form.formState.errors.newPassword?.message}
          {...form.register("newPassword")}
        />
        <PasswordField
          label="Confirmation du nouveau mot de passe"
          autoComplete="new-password"
          error={form.formState.errors.confirmation?.message}
          {...form.register("confirmation")}
        />
        {problem !== null && <ProblemNotice problem={problem} />}
        {change.isSuccess && (
          <Notice tone="success" title="Mot de passe modifié">
            Vos autres sessions ont été fermées.
          </Notice>
        )}
        <Button
          type="submit"
          variant="secondary"
          disabled={change.isPending}
          className="self-start"
        >
          Changer le mot de passe
        </Button>
      </form>
    </Card>
  );
}
