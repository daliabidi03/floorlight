import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

import { GlanceTile } from "@/features/profile/components/GlanceTile";
import { VERDICT_LABELS, ratioText } from "@/features/stress-testing/utils/verdict";
import { formatDate, formatDateTime, formatNumber } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import type { Zone } from "@/shared/lib/api/generated/risk-lab";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useAnalystDashboard } from "../hooks/useAnalystDashboard";
import type { StressReading } from "../utils/analyst-dashboard";

const UNAVAILABLE = "Indisponible pour le moment";

/** Le feu du dernier stress test : un mot, une icône et une couleur, jamais la couleur seule. */
const LIGHTS: Record<Zone, { label: string; className: string; Icon: typeof CircleCheck }> = {
  GREEN: { label: "Vert", className: "text-gain-text", Icon: CircleCheck },
  ORANGE: { label: "Orange", className: "text-warning-text", Icon: TriangleAlert },
  RED: { label: "Rouge", className: "text-loss-text", Icon: CircleAlert },
};

/** La couleur du chiffre de la tuile : rouge et vert disent un état, l'orange reste neutre. */
const LIGHT_TONES: Record<Zone, "gain" | "loss" | "neutral"> = {
  GREEN: "gain",
  ORANGE: "neutral",
  RED: "loss",
};

function RiskLight({ zone }: { zone: Zone }) {
  const { label, className, Icon } = LIGHTS[zone];
  return (
    <span className={classNames("inline-flex items-center gap-1.5 font-medium", className)}>
      <Icon size={18} aria-hidden="true" />
      {`Feu ${label.toLowerCase()}`}
    </span>
  );
}

function BankList({ reading }: { reading: StressReading }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {reading.banks.map((bank) => (
        <li
          key={bank.bankCode}
          className="flex flex-wrap items-baseline justify-between gap-2 py-3"
        >
          <span className="font-medium text-text">{bank.bankName}</span>
          <span className="flex items-baseline gap-3 text-sm">
            {bank.worstSolvency !== null && (
              <span className="text-text-muted">
                Solvabilité au pire :{" "}
                <span className="font-numeric">{ratioText(bank.worstSolvency)}</span>
              </span>
            )}
            <span
              className={bank.verdict === "FRAGILE" ? "font-medium text-loss-text" : "text-text"}
            >
              {VERDICT_LABELS[bank.verdict]}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Le tableau de bord de l'analyste de risque (EXT-127) : « Les banques résistent-elles ? ». Son
 * dernier stress test (feu, banques fragiles, banques sous le seuil de solvabilité de la BCT), puis
 * son dernier calcul actuariel. Les bilans sont ceux de la BCT ; le scénario est simulé.
 */
export function AnalystDashboard() {
  const { stress, stressProblem, retryStress, study, studyProblem, retryStudy } =
    useAnalystDashboard();
  const isStressPending = stress === undefined && stressProblem === null;
  const reading = stress?.reading ?? null;
  const threshold = reading?.solvencyThreshold ?? null;
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Le dernier stress test en trois chiffres"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <GlanceTile
          module="/stress-testing"
          label="Dernier stress test"
          to="/stress-testing"
          value={isStressPending ? null : reading === null ? "—" : LIGHTS[reading.light].label}
          tone={reading === null ? "neutral" : LIGHT_TONES[reading.light]}
          detail={
            stressProblem !== null
              ? UNAVAILABLE
              : stress === null
                ? "Aucun stress test lancé"
                : stress === undefined
                  ? ""
                  : `« ${stress.run.scenarioName} », le ${formatDate(stress.run.computedAt)}`
          }
        />
        <GlanceTile
          module="/stress-testing"
          label="Banques fragiles"
          to="/stress-testing"
          value={
            isStressPending
              ? null
              : reading === null
                ? "—"
                : `${formatNumber(reading.fragileCount, 0)} / ${formatNumber(reading.banks.length, 0)}`
          }
          detail={reading === null ? "" : "Franchissent un seuil clé"}
        />
        <GlanceTile
          module="/stress-testing/scenarios-and-thresholds"
          label="Sous le seuil de solvabilité"
          to="/stress-testing/scenarios-and-thresholds"
          value={
            isStressPending
              ? null
              : reading === null
                ? "—"
                : formatNumber(reading.belowSolvency.length, 0)
          }
          detail={threshold === null ? "" : `Sous ${ratioText(threshold)}, minimum de la BCT`}
        />
        <GlanceTile
          module="/actuarial"
          label="Dernier calcul actuariel"
          to={study == null ? "/actuarial" : `/actuarial?onglet=${study.tab}`}
          value={study === undefined ? null : study === null ? "—" : formatDate(study.createdAt)}
          detail={
            studyProblem !== null
              ? UNAVAILABLE
              : study === null
                ? "Aucun calcul enregistré"
                : study === undefined
                  ? ""
                  : `${study.kindLabel} · ${study.name}`
          }
        />
      </section>
      <Card
        title="Les banques résistent-elles au dernier scénario ?"
        actions={reading === null ? undefined : <DataBadge kind="simulated" />}
      >
        {stress != null && reading !== null && (
          <>
            <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-text-muted">
              <RiskLight zone={reading.light} />
              <span>{`« ${stress.run.scenarioName} », calculé le ${formatDateTime(stress.run.computedAt)}`}</span>
            </p>
            <BankList reading={reading} />
            <TakeawayLine>
              {reading.belowSolvency.length === 0
                ? "Aucune banque ne passe sous le minimum de solvabilité dans ce scénario."
                : `Au plus bas, ${reading.belowSolvency[0]?.bankName ?? ""} : ${ratioText(reading.belowSolvency[0]?.worstSolvency ?? 0)} de solvabilité.`}
            </TakeawayLine>
          </>
        )}
        {stress === null && (
          <EmptyState
            isCompact
            title="Aucun stress test"
            description="Choisissez des banques et un scénario : le verdict de chacune s'affiche ici."
            action={
              <ButtonLink to="/stress-testing" variant="secondary">
                Lancer un stress test
              </ButtonLink>
            }
          />
        )}
        {stressProblem !== null && (
          <ErrorState
            message={stressProblem.detail}
            correlationId={stressProblem.correlationId}
            onRetry={retryStress}
          />
        )}
        {isStressPending && <Skeleton className="h-48 w-full" />}
      </Card>
      {studyProblem !== null && (
        <ErrorState
          title="Le dernier calcul actuariel n'a pas pu être lu"
          message={studyProblem.detail}
          correlationId={studyProblem.correlationId}
          onRetry={retryStudy}
        />
      )}
    </div>
  );
}
