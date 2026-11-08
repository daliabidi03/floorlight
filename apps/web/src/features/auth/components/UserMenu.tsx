import { LogOut, UserRound } from "lucide-react";
import { Popover } from "radix-ui";
import { Link } from "react-router";

import { TourMenuActions } from "@/features/tour/components/TourMenuActions";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { useCurrentUser } from "../hooks/useCurrentUser";
import { useLogout } from "../hooks/useLogout";
import { ROLE_LABELS } from "../utils/roles";

/** Menu du compte (barre du haut) : pseudonyme, rôles, accès au profil et déconnexion. */
export function UserMenu() {
  const { account } = useCurrentUser();
  const { logout, isPending } = useLogout();
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={account === null ? "Mon compte" : `Mon compte : ${account.displayName}`}
        className="inline-flex min-h-10 items-center gap-2 rounded-field px-2 text-sm text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <UserRound size={18} aria-hidden="true" />
        <span className="hidden max-w-40 truncate sm:inline">{account?.displayName}</span>
        {account?.isExampleAccount === true && <DataBadge kind="example" isCompact />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 flex w-72 flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 text-text"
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
          {/* Sur un téléphone, la barre du haut n'a plus la place du bouton de thème */}
          <div className="sm:hidden">
            <ThemeToggle hasLabel />
          </div>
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
