import { Gamepad2, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";

import { canAccess } from "@/app/access";
import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { ArenaGuideResponse } from "@/shared/lib/api/generated/core-api";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useArenaGuide } from "../hooks/useArenaGuide";

import { ArenaGuideCard } from "./ArenaGuideCard";
import { ArenaTabGuide } from "./ArenaTabGuide";
import { ChallengesSection } from "./ChallengesSection";
import { CompetitionsSection } from "./CompetitionsSection";
import { GameRoomLeaderboardSection } from "./GameRoomLeaderboardSection";
import { MyStandingBand } from "./MyStandingBand";

/** L'onglet ouvert vit dans l'adresse (`?onglet=defis`) : un lien y mène directement. */
const TAB_PARAMETER = "onglet";
const COMPETITIONS_TAB = "concours";
const CHALLENGES_TAB = "defis";
const GAME_ROOM_TAB = "salle-des-jeux";
/** Concourir (défis, badges) : l'apprenant ; le formateur gère les concours sans concourir (EXT-123). */
const COMPETE = "arena:compete";
/** Lire le classement de la Salle des jeux : qui joue, ou qui suit les joueurs (même règle que l'API). */
const GAME_ROOM_BOARD_READERS = ["game_room:play", "competition:manage", "game_room:manage"];

/** Un onglet, précédé de « vous êtes ici » et de ce qu'on y fait (EXT-83). */
function TabWithGuide({
  guide,
  code,
  currentIndex,
  children,
}: {
  guide: ArenaGuideResponse | null;
  code: string;
  currentIndex?: number;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      <ArenaTabGuide guide={guide} code={code} currentIndex={currentIndex} />
      {children}
    </div>
  );
}

/**
 * L'Arène (FOR-06, ADR-026) : des concours entre élèves, au classement ajusté au risque, des
 * défis individuels qui donnent chacun un badge, et le classement de la Salle des jeux (EXT-40).
 */
export function ArenaPage() {
  const { hasPermission } = useCurrentUser();
  const canOpen = useCanOpen();
  const [params, setParams] = useSearchParams();
  // Un onglet n'existe que pour le rôle qui peut le lire : ni plus, ni moins (EXT-121)
  const tabs = [
    COMPETITIONS_TAB,
    ...(hasPermission(COMPETE) ? [CHALLENGES_TAB] : []),
    ...(canAccess(GAME_ROOM_BOARD_READERS, hasPermission) ? [GAME_ROOM_TAB] : []),
  ];
  const asked = params.get(TAB_PARAMETER) ?? COMPETITIONS_TAB;
  const tab = tabs.includes(asked) ? asked : COMPETITIONS_TAB;
  // Le guide, puis les onglets, arrivent ensemble : la carte du guide et le « vous êtes ici » de
  // chaque onglet ne poussent plus vers le bas un contenu déjà affiché (analyse du 14/11/2026 :
  // jusqu'à 150 px de décalage). Un guide en erreur n'empêche pas d'ouvrir les onglets.
  const { guide, problem, retry } = useArenaGuide();
  const isGuidePending = guide === null && problem === null;
  return (
    <div className="flex flex-col gap-6" aria-busy={isGuidePending}>
      <WorkspaceHeader
        trail={[{ label: "Formation" }, { label: "Arène" }]}
        icon={<Trophy size={30} />}
        iconTone="info"
        title="Arène des traders"
        badges={<DataBadge kind="simulated-execution" />}
        description="Participez à des concours et comparez vos performances : même capital, mêmes dates, un classement qui tient compte du risque pris ; des défis personnels, chacun avec son badge ; et le classement de la Salle des jeux."
        actions={
          canOpen("/game-room") ? (
            <ButtonLink
              to="/game-room"
              variant="secondary"
              size="sm"
              icon={<Gamepad2 size={16} aria-hidden="true" />}
            >
              Salle des jeux
            </ButtonLink>
          ) : undefined
        }
      />
      {/* Ma place dans le concours en cours, en tête (EXT-243, A.2 n° 6) */}
      <MyStandingBand />
      {isGuidePending ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          {/* Sans concours en cours, les onglets de l'Arène sont l'objet principal (EXT-243) */}
          <div className="min-w-0" data-primary>
            <Tabs
              label="Arène"
              value={tab}
              onValueChange={(value) => {
                setParams({ [TAB_PARAMETER]: value }, { replace: true });
              }}
              items={[
                {
                  value: COMPETITIONS_TAB,
                  label: "Concours",
                  content: (
                    <CompetitionsSection
                      guide={<ArenaTabGuide guide={guide} code={COMPETITIONS_TAB} />}
                      explanation={<ArenaGuideCard guide={guide} problem={problem} retry={retry} />}
                    />
                  ),
                },
                {
                  value: CHALLENGES_TAB,
                  label: "Défis et badges",
                  content: (
                    <TabWithGuide guide={guide} code={CHALLENGES_TAB}>
                      <ChallengesSection />
                    </TabWithGuide>
                  ),
                },
                {
                  value: GAME_ROOM_TAB,
                  label: "Salle des jeux",
                  content: (
                    <TabWithGuide guide={guide} code={GAME_ROOM_TAB}>
                      <GameRoomLeaderboardSection />
                    </TabWithGuide>
                  ),
                },
              ].filter((item) => tabs.includes(item.value))}
            />
          </div>
          {/* Le guide complet, replié : dans la colonne des explications des concours, après les
              onglets ailleurs ; la page s'ouvre sur les concours */}
          {tab !== COMPETITIONS_TAB && (
            <ArenaGuideCard guide={guide} problem={problem} retry={retry} />
          )}
        </>
      )}
    </div>
  );
}
