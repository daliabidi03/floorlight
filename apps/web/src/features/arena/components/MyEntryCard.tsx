import { ArrowLeftRight, UserPlus, Wallet } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";

import { myEntryText } from "../utils/competition-text";

interface MyEntryCardProps {
  competition: CompetitionResponse;
  canJoin: boolean;
  isJoining: boolean;
  onJoin: () => void;
}

/** Ma participation : m'inscrire, puis ouvrir et trader mon portefeuille dédié (ADR-026 D1, D3). */
export function MyEntryCard({ competition, canJoin, isJoining, onJoin }: MyEntryCardProps) {
  const entry = competition.myEntry;
  const isOver = competition.status === "FINISHED";
  return (
    <Card title="Ma participation" headingLevel={2}>
      {entry !== null ? (
        <div className="flex flex-col gap-3 text-sm">
          <p>{myEntryText(competition)}.</p>
          <p className="text-text-muted">
            {competition.status === "UPCOMING"
              ? `Votre portefeuille dédié est prêt ; le trading ouvre le ${formatDateTime(competition.startsAt)}.`
              : isOver
                ? "Le concours est fini : votre portefeuille dédié ne se trade plus, et il reste consultable."
                : `Tradez votre portefeuille dédié jusqu'au ${formatDateTime(competition.endsAt)} ; il ne se réinitialise pas.`}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink
              to={`/portfolios/${entry.portfolioId}`}
              variant="secondary"
              icon={<Wallet size={16} aria-hidden="true" />}
            >
              Mon portefeuille de concours
            </ButtonLink>
            {competition.status === "RUNNING" && (
              <ButtonLink
                to={`/trade?portfolioId=${entry.portfolioId}`}
                icon={<ArrowLeftRight size={16} aria-hidden="true" />}
              >
                Passer un ordre
              </ButtonLink>
            )}
          </div>
        </div>
      ) : isOver || competition.isArchived ? (
        <p className="text-sm">
          Ce concours est {isOver ? "terminé" : "archivé"} : on ne s'y inscrit plus.
        </p>
      ) : canJoin ? (
        <div className="flex flex-col gap-3 text-sm">
          <p>
            Vous n'êtes pas inscrit. L'inscription ouvre un portefeuille dédié, tradé seulement
            pendant le concours ; elle compte une seule fois.
          </p>
          <div>
            <Button
              onClick={onJoin}
              disabled={isJoining}
              icon={<UserPlus size={16} aria-hidden="true" />}
            >
              {isJoining ? "Inscription…" : "S'inscrire"}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm">
          Concourir, c'est trader le portefeuille dédié : l'inscription est réservée aux comptes qui
          passent des ordres. Vous suivez le classement.
        </p>
      )}
    </Card>
  );
}
