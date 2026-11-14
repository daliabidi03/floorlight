import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { z } from "zod";

import {
  type LoginResponse,
  useLogin,
  useResendEmailVerification,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { useSessionStore } from "@/shared/lib/session-store";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { PasswordField } from "@/shared/ui/PasswordField";
import { TextField } from "@/shared/ui/TextField";

import { useSession } from "../hooks/useSession";
import { emailSchema, safeRedirectPath } from "../utils/schemas";
import { signInReasonOf } from "../utils/sign-in-reason";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";
import { SocialLoginButtons } from "./SocialLoginButtons";
import { TotpLoginForm } from "./TotpLoginForm";

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Le mot de passe est obligatoire." }),
});
type LoginValues = z.infer<typeof loginSchema>;

/** Connexion (SEC-01) : e-mail et mot de passe, puis code de double authentification si elle est active. */
export function LoginPage() {
  const status = useSession();
  const [searchParams] = useSearchParams();
  const redirection = safeRedirectPath(searchParams.get("redirection"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const startSession = useSessionStore((state) => state.startSession);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const login = useLogin();
  const resend = useResendEmailVerification();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  function complete(response: LoginResponse) {
    if (response.status === "TOTP_REQUIRED" && response.challengeToken !== null) {
      setChallengeToken(response.challengeToken);
      return;
    }
    if (response.accessToken !== null) {
      startSession(response.accessToken);
      void queryClient.invalidateQueries();
      void navigate(redirection, { replace: true });
    }
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setProblem(null);
    resend.reset();
    try {
      complete(successOf(await login.mutateAsync({ data: values })).data);
    } catch (error) {
      setProblem(toProblem(error));
      form.resetField("password");
    }
  });

  if (status === "authenticated" && challengeToken === null) {
    return <Navigate to={redirection} replace />;
  }

  // La raison d'une redirection (« connectez-vous pour ouvrir… ») ; sinon, l'objectif suffit (EXT-61)
  const reason = searchParams.has("redirection") ? signInReasonOf(redirection) : null;
  return (
    <AuthPanel
      title="Se connecter"
      reason={reason}
      footer={
        <p>
          Pas encore de compte ?{" "}
          <Link to="/register" className="underline hover:text-text">
            Créer un compte
          </Link>
        </p>
      }
    >
      {challengeToken === null ? (
        <div className="flex flex-col gap-5">
          <SocialLoginButtons redirection={redirection} />
          <form
            noValidate
            onSubmit={(event) => void onSubmit(event)}
            className="flex flex-col gap-4"
          >
            <TextField
              label="Adresse e-mail"
              type="email"
              autoComplete="email"
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <div className="flex flex-col gap-1.5">
              <PasswordField
                label="Mot de passe"
                autoComplete="current-password"
                error={form.formState.errors.password?.message}
                {...form.register("password")}
              />
              {/* Là où on le cherche : sous le mot de passe, toujours visible (EXT-96) */}
              <Link
                to="/forgot-password"
                className="inline-flex min-h-10 items-center self-end text-sm underline underline-offset-4 hover:text-accent-text"
              >
                Mot de passe oublié ?
              </Link>
            </div>
            {problem !== null && <ProblemNotice problem={problem} />}
            {problem?.code === "EMAIL_NOT_VERIFIED" &&
              (resend.isSuccess ? (
                <Notice tone="success" title="Nouveau lien envoyé">
                  Ouvrez l'e-mail reçu pour confirmer votre adresse, puis reconnectez-vous.
                </Notice>
              ) : (
                <Button
                  variant="secondary"
                  disabled={resend.isPending}
                  onClick={() => {
                    resend.mutate({ data: { email: form.getValues("email") } });
                  }}
                >
                  Renvoyer le lien de confirmation
                </Button>
              ))}
            <Button type="submit" disabled={login.isPending}>
              {login.isPending ? "Connexion…" : "Se connecter"}
            </Button>
          </form>
        </div>
      ) : (
        <TotpLoginForm
          challengeToken={challengeToken}
          onAuthenticated={complete}
          onRestart={() => {
            setChallengeToken(null);
            setProblem(null);
          }}
        />
      )}
    </AuthPanel>
  );
}
