import { Compass } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { Card } from "@/shared/ui/Card";

import { hasSeenInvitation, useTourStore } from "../hooks/useTourStore";

/**
 * Proposée à la première connexion de chaque compte, puis plus jamais : la visite se relance du
 * Profil et du menu du compte (EXT-125). Elle suit le parcours du rôle, en 4 à 5 étapes.
 */
export function TourInvitation() {
  const { account } = useCurrentUser();
  const tour = useTourStore();
  if (account === null || hasSeenInvitation(tour, account.id)) {
    return null;
  }
  const { start, dismissInvitation } = tour;
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-lg font-semibold">Première visite ?</h2>
          <p className="text-sm text-text-muted">Le tour de Floorlight en deux minutes.</p>
        </div>
        <Button
          variant="secondary"
          icon={<Compass size={16} aria-hidden="true" />}
          onClick={() => {
            start(false, account.id);
          }}
        >
          Commencer la visite
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            dismissInvitation(account.id);
          }}
        >
          Plus tard
        </Button>
      </div>
    </Card>
  );
}
