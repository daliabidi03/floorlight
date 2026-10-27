import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { RoleCode } from "@/features/auth/utils/roles";
import { displayNameSchema, emailSchema } from "@/features/auth/utils/schemas";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";

import { useUserActions } from "../hooks/useUserActions";
import { RoleCheckboxes } from "./RoleCheckboxes";

const inviteSchema = z.object({ email: emailSchema, displayName: displayNameSchema });
type InviteValues = z.infer<typeof inviteSchema>;

/** Invitation d'un collaborateur (CTX-01) : il reçoit un e-mail pour choisir son mot de passe. */
export function InviteUserModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [roles, setRoles] = useState<RoleCode[]>(["ANALYST"]);
  const { invite } = useUserActions();
  const notify = useToastStore((state) => state.notify);
  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", displayName: "" },
  });

  // L'erreur éventuelle reste dans l'état de la mutation et s'affiche sous le formulaire
  const submit = form.handleSubmit((values) => {
    invite.mutate(
      { data: { ...values, roles } },
      {
        onSuccess: () => {
          notify({ tone: "success", title: "Invitation envoyée", description: values.email });
          form.reset();
          setIsOpen(false);
        },
      },
    );
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        invite.reset();
      }}
      title="Inviter un collaborateur"
      description="Le collaborateur reçoit un lien valable 72 heures pour choisir son mot de passe."
      trigger={
        <Button icon={<UserPlus size={16} aria-hidden="true" />}>Inviter un collaborateur</Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Adresse e-mail"
          type="email"
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <TextField
          label="Pseudonyme"
          error={form.formState.errors.displayName?.message}
          {...form.register("displayName")}
        />
        <RoleCheckboxes legend="Rôles" selected={roles} onChange={setRoles} isClient={false} />
        {invite.isError && <ProblemNotice problem={toProblem(invite.error)} />}
        <Button
          type="submit"
          disabled={invite.isPending || roles.length === 0}
          className="self-end"
        >
          Envoyer l'invitation
        </Button>
      </form>
    </Modal>
  );
}
