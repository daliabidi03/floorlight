import { LogOut, UserRound } from "lucide-react";
import { Popover } from "radix-ui";
import { Link } from "react-router";

import { AccountAvatar } from "@/features/auth/components/AccountAvatar";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { useMyAvatar } from "@/features/auth/hooks/useMyAvatar";
import { Button } from "@/shared/ui/Button";

/**
 * Le compte connecté, dans la barre publique (EXT-98) : l'avatar (photo ou initiales, EXT-102) ouvre un menu court, le profil et
 * la déconnexion. Radix gère le clavier, Échap et le clic à l'extérieur.
 */
export function PublicAccountMenu() {
  const { account } = useCurrentUser();
  const { logout, isPending } = useLogout();
  const { pictureUrl } = useMyAvatar();
  const name = account?.displayName ?? null;
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={name === null ? "Mon compte" : `Mon compte : ${name}`}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-field hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <AccountAvatar name={name} pictureUrl={pictureUrl} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 flex w-64 max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto flex-col gap-3 border border-border bg-surface-1 p-4 text-text"
        >
          {account !== null && (
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">{account.displayName}</span>
              <span className="truncate text-sm text-text-muted">{account.email}</span>
            </div>
          )}
          <Popover.Close asChild>
            <Link
              to="/profile"
              className="inline-flex min-h-10 items-center gap-2 px-2 text-sm hover:bg-surface-2"
            >
              <UserRound size={16} aria-hidden="true" />
              Profil
            </Link>
          </Popover.Close>
          <Button
            variant="secondary"
            size="sm"
            icon={<LogOut size={16} aria-hidden="true" />}
            disabled={isPending}
            onClick={logout}
          >
            Se déconnecter
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
