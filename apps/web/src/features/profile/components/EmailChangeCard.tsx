import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { emailSchema } from "@/features/auth/utils/schemas";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { PasswordField } from "@/shared/ui/PasswordField";
import { TextField } from "@/shared/ui/TextField";

import { useEmailChange } from "../hooks/useEmailChange";

const emailChangeSchema = z.object({
  newEmail: emailSchema,
  currentPassword: z.string().min(1, { error: "Le mot de passe actuel est obligatoire." }),
});
type EmailChangeValues = z.infer<typeof emailChangeSchema>;

/**
 * Changement d'adresse e-mail (EXT-52) : l'adresse ne change qu'après l'ouverture du lien envoyé à
 * la nouvelle ; l'ancienne est prévenue.
 */
export function EmailChangeCard({ currentEmail }: { currentEmail: string | null }) {
  const { request, isPending, sentTo, problem } = useEmailChange();
  const form = useForm<EmailChangeValues>({
    resolver: zodResolver(emailChangeSchema),
    defaultValues: { newEmail: "", currentPassword: "" },
  });

  const onSubmit = form.handleSubmit(async ({ newEmail, currentPassword }) => {
    if (await request(newEmail, currentPassword)) {
      form.reset();
    } else {
      form.resetField("currentPassword");
    }
  });

  return (
    <Card
      title="Adresse e-mail"
      description="Votre adresse ne change qu'après l'ouverture du lien envoyé à la nouvelle ; l'ancienne est prévenue."
    >
      <p className="mb-4 text-sm">
        <span className="text-text-muted">Adresse actuelle : </span>
        <span className="break-all">{currentEmail ?? "aucune"}</span>
      </p>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        <TextField
          label="Nouvelle adresse e-mail"
          type="email"
          autoComplete="email"
          error={form.formState.errors.newEmail?.message}
          {...form.register("newEmail")}
        />
        <PasswordField
          label="Mot de passe"
          autoComplete="current-password"
          hint="Compte ouvert avec un fournisseur, sans mot de passe ? Créez-en un avec « Mot de passe oublié »."
          error={form.formState.errors.currentPassword?.message}
          {...form.register("currentPassword")}
        />
        {problem !== null && <ProblemNotice problem={problem} />}
        {sentTo !== null && (
          <Notice tone="success" title="Lien envoyé">
            Ouvrez le lien reçu à {sentTo} pour confirmer le changement (valable 24 heures). Votre
            adresse actuelle a reçu un avis.
          </Notice>
        )}
        <Button type="submit" variant="secondary" disabled={isPending} className="self-start">
          Changer d'adresse
        </Button>
      </form>
    </Card>
  );
}
