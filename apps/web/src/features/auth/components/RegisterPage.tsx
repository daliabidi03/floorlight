import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";

import { useRegister } from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { PasswordField } from "@/shared/ui/PasswordField";
import { TextField } from "@/shared/ui/TextField";

import { showServerFieldErrors } from "../utils/form-errors";
import { displayNameSchema, emailSchema, newPasswordSchema, PASSWORD_HINT } from "../utils/schemas";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";
import { SocialLoginButtons } from "./SocialLoginButtons";

const registerSchema = z
  .object({
    displayName: displayNameSchema,
    email: emailSchema,
    password: newPasswordSchema,
    confirmation: z.string(),
  })
  .refine((values) => values.password === values.confirmation, {
    error: "Les deux mots de passe sont différents.",
    path: ["confirmation"],
  });
type RegisterValues = z.infer<typeof registerSchema>;

/**
 * Inscription d'un client (SEC-01, CTX-01) : il reçoit le rôle Trader et doit confirmer son e-mail.
 * Les collaborateurs, eux, sont invités par un administrateur.
 */
export function RegisterPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const register = useRegister();
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: "", email: "", password: "", confirmation: "" },
  });

  const onSubmit = form.handleSubmit(async ({ displayName, email, password }) => {
    setProblem(null);
    try {
      await register.mutateAsync({ data: { displayName, email, password } });
      setSentTo(email);
    } catch (error) {
      const failure = toProblem(error);
      setProblem(failure);
      showServerFieldErrors(failure, form.setError, ["displayName", "email", "password"]);
    }
  });

  return (
    <AuthPanel
      title="Créer un compte"
      description="Un compte gratuit pour apprendre et pratiquer le trading avec de l'argent virtuel."
      footer={
        <p>
          Déjà inscrit ?{" "}
          <Link to="/login" className="underline hover:text-text">
            Se connecter
          </Link>
        </p>
      }
    >
      {sentTo === null ? (
        <div className="flex flex-col gap-6">
          <form
            noValidate
            onSubmit={(event) => void onSubmit(event)}
            className="flex flex-col gap-4"
          >
            <TextField
              label="Pseudonyme"
              hint="Affiché dans les classements à la place de votre nom."
              autoComplete="nickname"
              error={form.formState.errors.displayName?.message}
              {...form.register("displayName")}
            />
            <TextField
              label="Adresse e-mail"
              type="email"
              autoComplete="email"
              hint="Chiffrée dans notre base ; elle sert à confirmer votre compte et à le récupérer."
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <PasswordField
              label="Mot de passe"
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
            <Button type="submit" disabled={register.isPending}>
              {register.isPending ? "Création…" : "Créer mon compte"}
            </Button>
          </form>
          <SocialLoginButtons redirection="/dashboard" />
        </div>
      ) : (
        <Notice tone="success" title="Vérifiez votre boîte aux lettres">
          <p>
            Si l'adresse <strong>{sentTo}</strong> est valide, un lien de confirmation vient d'y
            être envoyé (valable 24 heures). Ouvrez-le pour activer votre compte, puis
            connectez-vous.
          </p>
        </Notice>
      )}
    </AuthPanel>
  );
}
