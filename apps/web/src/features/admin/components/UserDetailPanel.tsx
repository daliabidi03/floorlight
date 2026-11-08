import { SidePanel } from "@/shared/ui/SidePanel";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useUserAccount } from "../hooks/useUserDirectory";
import { ACCOUNT_TYPE_LABELS, STATUS_LABELS } from "./accountLabels";
import { UserDetail } from "./UserDetail";

interface UserDetailPanelProps {
  userId: string | null;
  onClose: () => void;
}

/**
 * Détail d'un compte dans un panneau latéral (ADM-01, refonte 2 ADR-022 D11) : identité et statut,
 * rôles, sécurité, journal. Le serveur applique les règles (rôles réservés, pas d'auto-blocage).
 */
export function UserDetailPanel({ userId, onClose }: UserDetailPanelProps) {
  const { user } = useUserAccount(userId);
  return (
    <SidePanel
      open={userId !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={user === null ? "Compte" : user.displayName}
      {...(user === null
        ? {}
        : {
            description: `${ACCOUNT_TYPE_LABELS[user.accountType] ?? user.accountType} · ${STATUS_LABELS[user.status] ?? user.status}`,
          })}
    >
      {user === null ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <UserDetail key={user.id} user={user} onDeleted={onClose} />
      )}
    </SidePanel>
  );
}
