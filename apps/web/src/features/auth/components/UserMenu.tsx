import { LogOut, UserRound } from "lucide-react";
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

/** Menu du compte (barre du haut) : photo, pseudonyme, rôles, accès au profil et déconnexion. */
/** Le premier rôle du compte, en mots : celui du badge à côté du nom. */
function roleLabelOf(roles: readonly string[]): string {
  const [first] = roles;
  return first === undefined ? "" : (ROLE_LABELS[first] ?? first);
}

export function UserMenu() {
  const { account } = useCurrentUser();
  const { logout, isPending } = useLogout();
  const { pictureUrl } = useMyAvatar();
  return (
    <Popover.Root>
      <Popover.Trigger
        // Le nom dit tout le texte visible, rôle compris (WCAG 2.5.3)
        aria-label={
          account === null
            ? "Mon compte"
            : `Mon compte : ${account.displayName} ${roleLabelOf(account.roles)}`.trim()
        }
        className="inline-flex min-h-10 items-center gap-2 rounded-field px-2 text-sm text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <AccountAvatar name={account?.displayName ?? null} pictureUrl={pictureUrl} size={28} />
        <span className="hidden max-w-40 truncate xl:inline">{account?.displayName}</span>
        {/* Le rôle en badge, à côté du nom (EXT-196) */}
        {account !== null && roleLabelOf(account.roles) !== "" && (
          <span className="hidden rounded-full border border-border px-2 py-0.5 text-xs text-text-muted xl:inline">
            {roleLabelOf(account.roles)}
          </span>
        )}
        {account?.isExampleAccount === true && <DataBadge kind="example" isCompact />}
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
