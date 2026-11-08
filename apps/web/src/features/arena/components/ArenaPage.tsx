import { useSearchParams } from "react-router";

import { DataBadge } from "@/shared/ui/DataBadge";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { ChallengesSection } from "./ChallengesSection";
import { CompetitionsSection } from "./CompetitionsSection";
import { GameRoomLeaderboardSection } from "./GameRoomLeaderboardSection";

/** L'onglet ouvert vit dans l'adresse (`?onglet=defis`) : un lien y mène directement. */
const TAB_PARAMETER = "onglet";
const COMPETITIONS_TAB = "concours";
const CHALLENGES_TAB = "defis";
const GAME_ROOM_TAB = "salle-des-jeux";
const TABS = [COMPETITIONS_TAB, CHALLENGES_TAB, GAME_ROOM_TAB];

/**
 * L'Arène (FOR-06, ADR-026) : des concours entre élèves, au classement ajusté au risque, des
 * défis individuels qui donnent chacun un badge, et le classement de la Salle des jeux (EXT-40).
 */
export function ArenaPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get(TAB_PARAMETER) ?? COMPETITIONS_TAB;
  const tab = TABS.includes(asked) ? asked : COMPETITIONS_TAB;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Arène"
        actions={<DataBadge kind="simulated" />}
        description="Des concours entre élèves, au même capital et aux mêmes dates, classés en tenant compte du risque pris ; des défis personnels, chacun avec son badge ; et le classement de la Salle des jeux."
      />
      <Tabs
        label="Arène"
        value={tab}
        onValueChange={(value) => {
          setParams({ [TAB_PARAMETER]: value }, { replace: true });
        }}
        items={[
          { value: COMPETITIONS_TAB, label: "Concours", content: <CompetitionsSection /> },
          { value: CHALLENGES_TAB, label: "Défis et badges", content: <ChallengesSection /> },
          {
            value: GAME_ROOM_TAB,
            label: "Salle des jeux",
            content: <GameRoomLeaderboardSection />,
          },
        ]}
      />
    </div>
  );
}
