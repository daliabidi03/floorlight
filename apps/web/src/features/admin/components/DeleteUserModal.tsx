import { Trash2 } from "lucide-react";
import { useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { AccountResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useUserActions } from "../hooks/useUserActions";
import { isDeletionConfirmed } from "../utils/user-deletion";

interface DeleteUserModalProps {
  user: AccountResponse;
  onDeleted: () => void;
}

/**
 * Suppression d'un compte (EXT-27, ADR-044 D1) : l'administrateur recopie l'adresse e-mail du compte,
 * et le serveur la vérifie aussi. Les données personnelles sont effacées ; l'historique en ajout seul
 * (ordres, mouvements, journal d'audit) reste, sans rien qui permette de retrouver la personne.
 */
export function DeleteUserModal({ user, onDeleted }: DeleteUserModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const { deleteUser } = useUserActions();
  const notify = useToastStore((state) => state.notify);
  const expected = user.email ?? user.displayName;
  const isConfirmed = isDeletionConfirmed(typed, user);

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) {
          setTyped("");
          deleteUser.reset();
        }
      }}
      title={`Supprimer le compte de ${user.displayName} ?`}
      description="Cette suppression est définitive."
      trigger={
        <Button variant="danger" size="sm" icon={<Trash2 size={16} aria-hidden="true" />}>
          Supprimer le compte…
        </Button>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isConfirmed) {
            return;
          }
          deleteUser.mutate(
            { userId: user.id, data: { confirmation: typed } },
            {
              onSuccess: () => {
                notify({
                  tone: "success",
                  title: "Compte supprimé",
                  description: user.displayName,
                });
                setIsOpen(false);
                onDeleted();
              },
            },
          );
        }}
      >
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>
            Effacés : adresse e-mail, pseudonyme, mot de passe, double authentification,
            préférences.
          </li>
          <li>Fermés : toutes les sessions et les liens envoyés par e-mail.</li>
          <li>
            Gardés sans nom : ordres, mouvements de liquidités et journal d'audit, qui ne se
            modifient jamais.
          </li>
        </ul>
        <TextField
          label={`Recopiez ${user.email === null ? "le pseudonyme" : "l'adresse e-mail"} : ${expected}`}
          autoComplete="off"
          spellCheck={false}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        {deleteUser.isError && <ProblemNotice problem={toProblem(deleteUser.error)} />}
        <Button
          type="submit"
          variant="danger"
          className="self-start"
          disabled={!isConfirmed || deleteUser.isPending}
        >
          Supprimer définitivement
        </Button>
      </form>
    </Modal>
  );
}
