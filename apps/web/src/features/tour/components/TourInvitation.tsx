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
    <Card title="Première visite ?" description="Faites le tour de Floorlight en deux minutes.">
      <div className="flex flex-wrap gap-2">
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
