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
        description="Chaque changement est inscrit au journal d'audit."
      />
      {/* Les joueurs et les niveaux : l'objet principal (EXT-243, partie C) */}
      <div className="min-w-0" data-primary>
        <Tabs
          label="Suivi des joueurs"
          items={[
            { value: "players", label: "Joueurs", content: <GamePlayersPanel /> },
            { value: "levels", label: "Niveaux", content: <GameLevelsPanel /> },
          ]}
        />
      </div>
    </div>
  );
}
