import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useProvideOidcEmail } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { emailSchema } from "../utils/schemas";
import { socialOutcomeOf } from "../utils/social-outcomes";
import { ProblemNotice } from "./ProblemNotice";

const emailFormSchema = z.object({ email: emailSchema });
type EmailValues = z.infer<typeof emailFormSchema>;

/**
 * Le fournisseur n'a donné aucune adresse (X, souvent ; EXT-95) : la personne saisit la sienne. Elle
 * n'est jamais tenue pour vérifiée : un lien part pour la confirmer (compte nouveau), ou à l'adresse
 * du compte existant pour confirmer la liaison. La demande vaut 30 minutes, une seule fois.
 */
export function SocialEmailForm({ request }: { request: string }) {
  const provide = useProvideOidcEmail();
  const form = useForm<EmailValues>({
    resolver: zodResolver(emailFormSchema),
    defaultValues: { email: "" },
  });

  if (provide.isSuccess) {
    const { outcome, emailHint } = successOf(provide.data).data;
    const fragment = new URLSearchParams({ outcome, email: emailHint ?? "" });
    const message = socialOutcomeOf(fragment) ?? {
      tone: "info" as const,
      title: "Déjà relié",
      detail: "Ce compte du fournisseur est déjà relié : reconnectez-vous avec lui.",
    };
    return (
      <Notice tone={message.tone} title={message.title}>
        {message.detail}
      </Notice>
    );
  }
  return (
    <form
      noValidate
      onSubmit={(event) =>
        void form.handleSubmit((values) => {
          provide.mutate({ data: { request, email: values.email } });
        })(event)
      }
      className="flex flex-col gap-4"
    >
      <p className="text-sm">
        Le fournisseur n'a pas donné d'adresse e-mail. Indiquez la vôtre : un lien va vous être
        envoyé pour la confirmer.
      </p>
      <TextField
        label="Adresse e-mail"
        type="email"
        autoComplete="email"
        error={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      {provide.isError && <ProblemNotice problem={toProblem(provide.error)} />}
      <Button type="submit" disabled={provide.isPending}>
        Recevoir le lien
      </Button>
    </form>
  );
}
