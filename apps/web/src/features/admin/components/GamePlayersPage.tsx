import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { GameLevelsPanel } from "./GameLevelsPanel";
import { GamePlayersPanel } from "./GamePlayersPanel";

/**
 * Suivi des joueurs (EXT-48, EXT-49) : chaque joueur, ses leçons lues et sa Salle des jeux ; ses
 * niveaux ouverts ou fermés et la remise à zéro de sa progression ; les réglages de chaque niveau.
 * Réservé à l'administrateur ; chaque changement est vérifié par le serveur et audité.
 */
export function GamePlayersPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suivi des joueurs"
        description="Où en est chaque joueur dans l'Académie et la Salle des jeux, et les réglages de chaque niveau. Chaque changement est inscrit au journal d'audit."
      />
      <Tabs
        label="Suivi des joueurs"
        items={[
          { value: "players", label: "Joueurs", content: <GamePlayersPanel /> },
          { value: "levels", label: "Niveaux", content: <GameLevelsPanel /> },
        ]}
      />
    </div>
  );
}
