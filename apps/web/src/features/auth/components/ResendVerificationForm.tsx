import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useResendEmailVerification } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { emailSchema } from "../utils/schemas";
import { ProblemNotice } from "./ProblemNotice";

const resendSchema = z.object({ email: emailSchema });
type ResendValues = z.infer<typeof resendSchema>;

/** Demande d'un nouveau lien de confirmation (la réponse ne dit pas si l'adresse a un compte). */
export function ResendVerificationForm() {
  const resend = useResendEmailVerification();
  const form = useForm<ResendValues>({
    resolver: zodResolver(resendSchema),
    defaultValues: { email: "" },
  });

  if (resend.isSuccess) {
    return (
      <Notice tone="success" title="Demande enregistrée">
        Si cette adresse attend une confirmation, un nouveau lien vient d'y être envoyé.
      </Notice>
    );
  }
  return (
    <form
      noValidate
      onSubmit={(event) =>
        void form.handleSubmit((values) => {
          resend.mutate({ data: values });
        })(event)
      }
      className="flex flex-col gap-3"
    >
      <TextField
        label="Recevoir un nouveau lien à l'adresse"
        type="email"
        autoComplete="email"
        error={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      {resend.isError && <ProblemNotice problem={toProblem(resend.error)} />}
      <Button type="submit" variant="secondary" disabled={resend.isPending}>
        Envoyer un nouveau lien
      </Button>
    </form>
  );
}
