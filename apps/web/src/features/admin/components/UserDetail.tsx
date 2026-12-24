import { KeyRound, LockOpen, LogOut, Mail, MailCheck, Power, PowerOff } from "lucide-react";
import { useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ROLE_LABELS, type RoleCode } from "@/features/auth/utils/roles";
import type { AccountResponse } from "@/shared/lib/api/generated/core-api";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { Tabs } from "@/shared/ui/Tabs";
import { useToastStore } from "@/shared/ui/toast-store";

import { useUserActions } from "../hooks/useUserActions";
import { DeleteUserModal } from "./DeleteUserModal";
import { InvitationLink } from "./InvitationLink";
import { RenameUserForm } from "./RenameUserForm";
import { RoleCheckboxes } from "./RoleCheckboxes";
import { UserAuditHistory } from "./UserAuditHistory";

function isRoleCode(role: string): role is RoleCode {
  return role in ROLE_LABELS;
}

interface UserDetailProps {
  user: AccountResponse;
  /** Le compte vient d'être supprimé : le panneau se ferme. */
  onDeleted: () => void;
}

/**
 * Le détail d'un compte, par onglets (ADM-01, ADR-022 D11, EXT-27) : identité, statut et sécurité ;
 * rôles ; journal des actions sur ce compte. Sur son propre compte, l'administrateur passe par
 * Profil (ADR-044 D3) : les actions qui le couperaient de la plateforme ne sont pas proposées ici.
 */
export function UserDetail({ user, onDeleted }: UserDetailProps) {
  const { account: me, hasPermission } = useCurrentUser();
  const isSelf = me?.id === user.id;
  const canManage = hasPermission("user:manage");
  const canReadAudit = hasPermission("audit:read");
  const timezone = usePreferencesStore((state) => state.timezone);
  const notify = useToastStore((state) => state.notify);
  const actions = useUserActions();
  const [roles, setRoles] = useState<RoleCode[]>(user.roles.filter(isRoleCode));
  const target = { userId: user.id };
  const resent = actions.resendInvitation.data;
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
    actions.rename,
    actions.sendPasswordReset,
    actions.revokeSessions,
  ].find((mutation) => mutation.isError);

  const account = (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-text-muted">E-mail</dt>
        <dd className="break-all">{user.email ?? "effacé"}</dd>
        <dt className="text-text-muted">Rôles</dt>
        <dd>{user.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ") || "aucun"}</dd>
        <dt className="text-text-muted">Créé le</dt>
        <dd className="font-numeric">{formatDateTime(user.createdAt, timezone)}</dd>
        <dt className="text-text-muted">Dernière connexion</dt>
        <dd className="font-numeric">
          {user.lastLoginAt === null ? "jamais" : formatDateTime(user.lastLoginAt, timezone)}
        </dd>
        <dt className="text-text-muted">Double authentification</dt>
        <dd>{user.isTotpEnabled ? "Activée" : "Désactivée"}</dd>
        <dt className="text-text-muted">Verrouillage</dt>
        <dd>
          {user.isLocked && user.lockedUntil !== null
            ? `verrouillé jusqu'au ${formatDateTime(user.lockedUntil, timezone)}`
            : `non (${String(user.failedLoginCount)} échec(s) récent(s))`}
        </dd>
      </dl>
      {canManage && <RenameUserForm userId={user.id} displayName={user.displayName} />}
      {canManage && isSelf && (
        <Notice tone="info" title="C'est votre compte">
          Votre mot de passe, vos sessions et la suppression de votre compte se gèrent depuis
          Profil.
        </Notice>
      )}
      {resent?.data.invitationLink && <InvitationLink link={resent.data.invitationLink} />}
      {canManage && (
        <div className="flex flex-wrap gap-2">
          {user.status === "ACTIVE" && !isSelf && (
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
                actions.resendInvitation.mutate(target, {
                  onSuccess: (response) => {
                    if (!response.data.invitationLink) {
                      done("Invitation renvoyée").onSuccess();
                    }
                  },
                });
              }}
            >
              Renvoyer l'invitation
            </Button>
          )}
          {user.status === "ACTIVE" && !isSelf && (
            <Button
              variant="secondary"
              size="sm"
              icon={<MailCheck size={16} aria-hidden="true" />}
              onClick={() => {
                actions.sendPasswordReset.mutate(
                  target,
                  done("Lien de réinitialisation envoyé à l'adresse du compte"),
                );
              }}
            >
              Envoyer un lien de réinitialisation
            </Button>
          )}
          {!isSelf && (
            <Button
              variant="secondary"
              size="sm"
              icon={<LogOut size={16} aria-hidden="true" />}
              onClick={() => {
                actions.revokeSessions.mutate(target, done("Toutes les sessions sont fermées"));
              }}
            >
              Déconnecter partout
            </Button>
          )}
        </div>
      )}
      {canManage && !isSelf && (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <p className="text-sm text-text-muted">
            Supprimer efface les données personnelles du compte ; son historique reste, sans nom.
          </p>
          <div>
            <DeleteUserModal user={user} onDeleted={onDeleted} />
          </div>
        </div>
      )}
    </div>
  );

  const roleEditor = (
    <div className="flex flex-col gap-3">
      <RoleCheckboxes
        legend="Rôles du compte"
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
  );

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        label={`Compte de ${user.displayName}`}
        items={[
          { value: "compte", label: "Compte", content: account },
          ...(canManage ? [{ value: "roles", label: "Rôles", content: roleEditor }] : []),
          ...(canReadAudit
            ? [
                {
                  value: "journal",
                  label: "Journal",
                  content: <UserAuditHistory userId={user.id} />,
                },
              ]
            : []),
        ]}
      />
      {failure !== undefined && <ProblemNotice problem={toProblem(failure.error)} />}
    </div>
  );
}
