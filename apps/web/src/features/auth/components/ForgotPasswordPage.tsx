import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";

import { useRequestPasswordReset } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { emailSchema } from "../utils/schemas";
import { AuthPanel } from "./AuthPanel";
import { ProblemNotice } from "./ProblemNotice";

const forgotSchema = z.object({ email: emailSchema });
type ForgotValues = z.infer<typeof forgotSchema>;

/** Mot de passe oublié (SEC-01) : un lien valable 30 minutes est envoyé par e-mail. */
export function ForgotPasswordPage() {
  const request = useRequestPasswordReset();
  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  return (
    <AuthPanel
      title="Mot de passe oublié"
      description="Indiquez votre adresse : vous recevrez un lien pour choisir un nouveau mot de passe."
      footer={
        <Link to="/login" className="underline hover:text-text">
          Revenir à la connexion
        </Link>
      }
    >
      {request.isSuccess ? (
        <Notice tone="success" title="Vérifiez votre boîte aux lettres">
          Si un compte actif utilise cette adresse, un lien vient d'y être envoyé. Il est valable 30
          minutes et ne sert qu'une fois.
        </Notice>
      ) : (
        <form
          noValidate
          onSubmit={(event) =>
            void form.handleSubmit((values) => {
              request.mutate({ data: values });
            })(event)
          }
          className="flex flex-col gap-4"
        >
          <TextField
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            error={form.formState.errors.email?.message}
            {...form.register("email")}
          />
          {request.isError && <ProblemNotice problem={toProblem(request.error)} />}
          <Button type="submit" disabled={request.isPending}>
            Recevoir le lien
          </Button>
        </form>
      )}
    </AuthPanel>
  );
}
