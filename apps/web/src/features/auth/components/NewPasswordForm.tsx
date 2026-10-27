import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { PasswordField } from "@/shared/ui/PasswordField";

import { PASSWORD_HINT, passwordWithConfirmationSchema } from "../utils/schemas";
import { ProblemNotice } from "./ProblemNotice";

type NewPasswordValues = z.infer<typeof passwordWithConfirmationSchema>;

interface NewPasswordFormProps {
  submitLabel: string;
  /** Envoie le nouveau mot de passe ; une erreur levée est affichée sous le formulaire. */
  onSubmit: (password: string) => Promise<unknown>;
}

/** Choix d'un nouveau mot de passe, saisi deux fois (lien « mot de passe oublié » ou invitation). */
export function NewPasswordForm({ submitLabel, onSubmit }: NewPasswordFormProps) {
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const form = useForm<NewPasswordValues>({
    resolver: zodResolver(passwordWithConfirmationSchema),
    defaultValues: { password: "", confirmation: "" },
  });

  const submit = form.handleSubmit(async ({ password }) => {
    setProblem(null);
    try {
      await onSubmit(password);
    } catch (error) {
      setProblem(toProblem(error));
    }
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <PasswordField
        label="Nouveau mot de passe"
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        error={form.formState.errors.password?.message}
        {...form.register("password")}
      />
      <PasswordField
        label="Confirmation du mot de passe"
        autoComplete="new-password"
        error={form.formState.errors.confirmation?.message}
        {...form.register("confirmation")}
      />
      {problem !== null && <ProblemNotice problem={problem} />}
      <Button type="submit" disabled={form.formState.isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
