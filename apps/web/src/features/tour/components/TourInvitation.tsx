import { Compass } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

import { useTourStore } from "../hooks/useTourStore";

/** Proposée à la première connexion, puis plus jamais : la visite reste dans le menu du compte. */
export function TourInvitation() {
  const { hasSeenInvitation, start, dismissInvitation } = useTourStore();
  if (hasSeenInvitation) {
    return null;
  }
  return (
    <Card title="Première visite ?" description="Faites le tour de Floorlight en deux minutes.">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<Compass size={16} aria-hidden="true" />}
          onClick={() => {
            start(false);
          }}
        >
          Commencer la visite
        </Button>
        <Button variant="ghost" onClick={dismissInvitation}>
          Plus tard
        </Button>
      </div>
    </Card>
  );
}
