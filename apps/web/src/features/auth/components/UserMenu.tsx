import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { Popover } from "radix-ui";
import { Link } from "react-router";

import { TourMenuActions } from "@/features/tour/components/TourMenuActions";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";

import { useCurrentUser } from "../hooks/useCurrentUser";
import { useLogout } from "../hooks/useLogout";
import { useMyAvatar } from "../hooks/useMyAvatar";
import { ROLE_LABELS } from "../utils/roles";
import { AccountAvatar } from "./AccountAvatar";

/**
 * Menu du compte (barre du haut ; composant de profil refait par EXT-236-R2, image 5) : l'avatar
 * (la photo choisie par l'utilisateur, sinon ses initiales), le nom et le rôle sur deux lignes quand
 * la place le permet, un chevron ; le menu donne le profil et la déconnexion. Le nom du bouton
 * contient tout son texte visible, dans l'ordre (WCAG 2.5.3) : « Mon compte : nom, rôle ».
 */
export function UserMenu({ roleLabel = null }: { roleLabel?: string | null }) {
  const { account } = useCurrentUser();
  const { logout, isPending } = useLogout();
  const { pictureUrl } = useMyAvatar();
  const accountName =
    account === null
      ? "Mon compte"
      : `Mon compte : ${account.displayName}${roleLabel === null ? "" : `, ${roleLabel}`}`;
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={accountName}
        className="group inline-flex h-(--control-md) min-w-0 items-center gap-2 rounded-field px-1 text-left text-text-muted hover:bg-surface-2 hover:text-text @min-[81rem]:pr-2"
      >
        <AccountAvatar name={account?.displayName ?? null} pictureUrl={pictureUrl} size={30} />
        <span className="hidden min-w-0 flex-col leading-4 @min-[81rem]:flex">
          <span className="max-w-36 truncate text-[0.8125rem] font-semibold text-text">
            {account?.displayName}
          </span>
          {roleLabel !== null && (
            <span className="max-w-36 truncate text-xs text-text-muted">{roleLabel}</span>
          )}
        </span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="hidden shrink-0 transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none @min-[81rem]:block"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 flex w-72 max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 text-text"
        >
          {account !== null && (
            <div>
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {account.displayName}
                {account.isDemo && <DataBadge kind="demo" />}
                {account.isExampleAccount && <DataBadge kind="example" />}
              </p>
              <p className="text-sm text-text-muted">{account.email}</p>
              <p className="mt-1 text-xs text-text-muted">
                {account.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ")} ·{" "}
                {account.accountType === "COLLABORATOR" ? "collaborateur" : "client"}
              </p>
              {account.isExampleAccount && (
                <p className="mt-2 text-xs text-text-muted">
                  Compte de démonstration : il arrive avec des exemples créés par la plateforme
                  (portefeuille, backtest, partie de scénario, leçons), en argent virtuel.
                </p>
              )}
            </div>
          )}
          <Popover.Close asChild>
            <Link
              to="/profile"
              className="inline-flex min-h-10 items-center gap-2 rounded-field px-2 text-sm hover:bg-surface-2"
            >
              <UserRound size={16} aria-hidden="true" />
              Mon profil
            </Link>
          </Popover.Close>
          <TourMenuActions />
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
