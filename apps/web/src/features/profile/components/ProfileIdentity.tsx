import { Camera } from "lucide-react";
import { useState } from "react";

import { AccountAvatar } from "@/features/auth/components/AccountAvatar";
import { useMyAvatar } from "@/features/auth/hooks/useMyAvatar";
import { ROLE_LABELS } from "@/features/auth/utils/roles";
import type { AccountResponse } from "@/shared/lib/api/generated/core-api";
import { formatDate } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";

import { AvatarDialog } from "./AvatarDialog";

const AVATAR_SIZE = 80;

/**
 * L'en-tête de Mon profil (EXT-102) : la photo, le pseudonyme, les rôles, le type de compte et la
 * date d'inscription ; « Changer la photo » ouvre la photo et la galerie.
 */
export function ProfileIdentity({ account }: { account: AccountResponse }) {
  const { avatar, pictureUrl } = useMyAvatar();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const roles = account.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ");
  return (
    <div className="flex flex-col gap-4 border-y border-border py-5 sm:flex-row sm:items-center">
      <AccountAvatar name={account.displayName} pictureUrl={pictureUrl} size={AVATAR_SIZE} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 font-display text-2xl text-balance [overflow-wrap:anywhere]">
          {account.displayName}
          {account.isDemo && <DataBadge kind="demo" />}
        </p>
        <p className="text-sm text-text-muted">
          {roles} · {account.accountType === "COLLABORATOR" ? "collaborateur" : "client"} · inscrit
          le <span className="font-numeric">{formatDate(account.createdAt)}</span>
        </p>
      </div>
      <Button
        variant="secondary"
        icon={<Camera size={16} aria-hidden="true" />}
        onClick={() => {
          setIsDialogOpen(true);
        }}
        className="self-start sm:self-center"
      >
        Changer la photo
      </Button>
      <AvatarDialog
        name={account.displayName}
        avatar={avatar}
        pictureUrl={pictureUrl}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
      />
    </div>
  );
}
