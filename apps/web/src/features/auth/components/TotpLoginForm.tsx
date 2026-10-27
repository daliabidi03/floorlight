import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { type LoginResponse, useLoginWithTotp } from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { totpCodeSchema } from "../utils/schemas";
import { ProblemNotice } from "./ProblemNotice";

const totpSchema = z.object({ code: totpCodeSchema });
type TotpValues = z.infer<typeof totpSchema>;

interface TotpLoginFormProps {
  challengeToken: string;
  onAuthenticated: (response: LoginResponse) => void;
  /** Retour à la saisie du mot de passe (défi expiré, autre compte…). */
  onRestart: () => void;
}

/** Seconde étape de la connexion : le code à 6 chiffres de l'application d'authentification (SEC-01). */
export function TotpLoginForm({ challengeToken, onAuthenticated, onRestart }: TotpLoginFormProps) {
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const loginWithTotp = useLoginWithTotp();
  const form = useForm<TotpValues>({
    resolver: zodResolver(totpSchema),
    defaultValues: { code: "" },
  });

  const onSubmit = form.handleSubmit(async ({ code }) => {
    setProblem(null);
    try {
      const response = successOf(
        await loginWithTotp.mutateAsync({ data: { challengeToken, code } }),
      );
      onAuthenticated(response.data);
    } catch (error) {
      setProblem(toProblem(error));
      form.reset({ code: "" });
    }
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
      <p className="text-sm text-text">
        Ouvrez votre application d'authentification (Google Authenticator, FreeOTP…) et saisissez le
        code à 6 chiffres affiché pour Floorlight.
      </p>
      <TextField
        label="Code de vérification"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        error={form.formState.errors.code?.message}
        {...form.register("code")}
      />
      {problem !== null && <ProblemNotice problem={problem} />}
      <Button type="submit" disabled={loginWithTotp.isPending}>
        {loginWithTotp.isPending ? "Vérification…" : "Valider le code"}
      </Button>
      <Button variant="ghost" onClick={onRestart}>
        Recommencer la connexion
      </Button>
    </form>
  );
}
