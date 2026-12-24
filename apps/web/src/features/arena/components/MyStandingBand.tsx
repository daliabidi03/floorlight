import { Link } from "react-router";

import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import type { ReactNode } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { formatDate, formatPoints, formatRate } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ChangeValue } from "@/shared/ui/ChangeValue";

import { useLeaderboard } from "../hooks/useCompetitions";
import { competitionPath } from "../utils/competition-text";

/** Les décimales du classement, les mêmes que son tableau (F-ARN-01). */
const RATIO_DECIMALS = 2;

/** Mon concours en cours et mes chiffres, lus sur son classement (une seule requête de plus). */
function RunningStanding({ competition }: { competition: CompetitionResponse }) {
  const { hasPermission } = useCurrentUser();
  const canTrade = hasPermission("order:place");
  const { leaderboard } = useLeaderboard(competition.id);
  const mine = leaderboard?.standings.find((standing) => standing.isMe) ?? null;
  // Gain ou perte : signe, flèche et couleur (EXT-243, jury) ; la plus forte baisse est une perte
  const figures: { label: string; value: ReactNode }[] = [
    {
      label: "Rang",
      value:
        mine === null
          ? "—"
          : `${String(mine.rank)} sur ${String(leaderboard?.standings.length ?? 0)}`,
    },
    {
      label: "Score",
      value:
        mine === null ? (
          "—"
        ) : (
          <ChangeValue ratio={null} text={formatPoints(mine.score)} direction={mine.score} />
        ),
    },
    {
      label: "Rendement",
      value:
        mine === null ? (
          "—"
        ) : (
          <ChangeValue ratio={mine.totalReturn} fractionDigits={RATIO_DECIMALS} />
        ),
    },
    {
      label: "Plus forte baisse",
      value:
        mine === null ? (
          "—"
        ) : (
          <ChangeValue
            ratio={null}
            text={
              mine.maxDrawdown > 0
                ? `-${formatRate(mine.maxDrawdown, RATIO_DECIMALS)}`
                : formatRate(0, RATIO_DECIMALS)
            }
            direction={-mine.maxDrawdown}
          />
        ),
    },
  ];
  return (
    <section
      aria-labelledby="my-standing"
      className="hero-panel flex flex-col gap-4 rounded-card p-5 lg:flex-row lg:items-center lg:justify-between"
      data-primary
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 id="my-standing" className="section-label">
          Mon concours en cours
        </h2>
        <Link
          to={competitionPath(competition.id)}
          className="truncate text-sm font-medium text-accent-text underline-offset-4 hover:underline"
        >
          {competition.title}
        </Link>
        <p className="font-numeric text-xs text-text-muted">
          Du {formatDate(competition.startsAt)} au {formatDate(competition.endsAt)}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label} className="min-w-0">
            <dt className="text-xs text-text-muted">{figure.label}</dt>
            <dd className="font-numeric text-base whitespace-nowrap text-text">{figure.value}</dd>
          </div>
        ))}
      </dl>
      {canTrade && competition.myEntry !== null && (
        <ButtonLink
          to={`/trade?portfolioId=${competition.myEntry.portfolioId}`}
          className="w-full lg:w-auto lg:shrink-0"
        >
          Trader dans ce concours
        </ButtonLink>
      )}
    </section>
  );
}

/**
 * La bande de tête de l'Arène (EXT-243, A.2 n° 6) : le rang, le score, le rendement et la plus
 * forte baisse de l'apprenant dans son concours en cours, avec les données du classement. Rien
 * sans concours en cours où il est inscrit.
 */
export function MyStandingBand({ competitions }: { competitions: CompetitionResponse[] | null }) {
  const running =
    competitions?.find(
      (competition) =>
        !competition.isArchived && competition.status === "RUNNING" && competition.myEntry !== null,
    ) ?? null;
  return running === null ? null : <RunningStanding competition={running} />;
}
