import { KeyRound, LockOpen, Mail, Power, PowerOff } from "lucide-react";
import { useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { ROLE_LABELS, type RoleCode } from "@/features/auth/utils/roles";
import type { AccountResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useToastStore } from "@/shared/ui/toast-store";

import { useUserActions } from "../hooks/useUserActions";
import { ACCOUNT_TYPE_LABELS, STATUS_LABELS } from "./accountLabels";
import { RoleCheckboxes } from "./RoleCheckboxes";

function isRoleCode(role: string): role is RoleCode {
  return role in ROLE_LABELS;
}

/**
 * Gestion d'un compte (ADM-01) : rôles, activation, déverrouillage, réinitialisation de la 2FA,
 * nouvel envoi de l'invitation. Le serveur applique les règles (rôles réservés, pas d'auto-blocage).
 */
export function UserManageModal({ user }: { user: AccountResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const notify = useToastStore((state) => state.notify);
  const actions = useUserActions();
  const [roles, setRoles] = useState<RoleCode[]>(user.roles.filter(isRoleCode));
  const target = { userId: user.id };
  const done = (title: string) => ({
    onSuccess: () => {
      notify({ tone: "success", title, description: user.displayName });
    },
  });
  const failure = [
    actions.changeRoles,
    actions.changeStatus,
    actions.unlock,
    actions.resetTotp,
    actions.resendInvitation,
  ].find((mutation) => mutation.isError);

  return (
    <Modal
      title={`Gérer le compte de ${user.displayName}`}
      description={`${ACCOUNT_TYPE_LABELS[user.accountType] ?? user.accountType} · ${STATUS_LABELS[user.status] ?? user.status}`}
      trigger={
        <Button variant="secondary" size="sm" aria-label={`Gérer le compte de ${user.displayName}`}>
          Gérer
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="text-text-muted">E-mail</dt>
          <dd className="break-all">{user.email}</dd>
          <dt className="text-text-muted">Dernière connexion</dt>
          <dd className="font-numeric">
            {user.lastLoginAt === null ? "jamais" : formatDateTime(user.lastLoginAt, timezone)}
          </dd>
          <dt className="text-text-muted">Double authentification</dt>
          <dd>{user.isTotpEnabled ? "active" : "inactive"}</dd>
        </dl>

        <div className="flex flex-col gap-3">
          <RoleCheckboxes
            legend="Rôles"
            selected={roles}
            onChange={setRoles}
            isClient={user.accountType === "CLIENT"}
          />
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            disabled={roles.length === 0 || actions.changeRoles.isPending}
            onClick={() => {
              actions.changeRoles.mutate({ ...target, data: { roles } }, done("Rôles enregistrés"));
            }}
          >
            Enregistrer les rôles
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {user.status === "ACTIVE" && (
            <Button
              variant="danger"
              size="sm"
              icon={<PowerOff size={16} aria-hidden="true" />}
              onClick={() => {
                actions.changeStatus.mutate(
                  { ...target, data: { status: "DISABLED" } },
                  done("Compte désactivé"),
                );
              }}
            >
              Désactiver
            </Button>
          )}
          {user.status === "DISABLED" && (
            <Button
              variant="secondary"
              size="sm"
              icon={<Power size={16} aria-hidden="true" />}
              onClick={() => {
                actions.changeStatus.mutate(
                  { ...target, data: { status: "ACTIVE" } },
                  done("Compte réactivé"),
                );
              }}
            >
              Réactiver
            </Button>
          )}
          {user.isLocked && (
            <Button
              variant="secondary"
              size="sm"
              icon={<LockOpen size={16} aria-hidden="true" />}
              onClick={() => {
                actions.unlock.mutate(target, done("Compte déverrouillé"));
              }}
            >
              Déverrouiller
            </Button>
          )}
          {user.isTotpEnabled && (
            <Button
              variant="secondary"
              size="sm"
              icon={<KeyRound size={16} aria-hidden="true" />}
              onClick={() => {
                actions.resetTotp.mutate(target, done("Double authentification réinitialisée"));
              }}
            >
              Réinitialiser la 2FA
            </Button>
          )}
          {user.status === "INVITED" && (
            <Button
              variant="secondary"
              size="sm"
              icon={<Mail size={16} aria-hidden="true" />}
              onClick={() => {
                actions.resendInvitation.mutate(target, done("Invitation renvoyée"));
              }}
            >
              Renvoyer l'invitation
            </Button>
          )}
        </div>
        {failure !== undefined && <ProblemNotice problem={toProblem(failure.error)} />}
      </div>
    </Modal>
  );
}
