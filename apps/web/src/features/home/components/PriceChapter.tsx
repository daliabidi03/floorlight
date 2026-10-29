import { Shuffle } from "lucide-react";
import { useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Formula } from "@/shared/ui/Formula";
import { PriceFlash } from "@/shared/ui/motion/PriceFlash";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useDemoPricePath } from "../hooks/useDemoPricePath";
import { usePriceArrival } from "../hooks/usePriceArrival";
import { DEMO_STEPS } from "../utils/demo-order";
import { DemoFrame } from "./DemoFrame";
import { HomeChapter } from "./HomeChapter";
import { PricePathChart } from "./PricePathChart";
import { ReferenceLiveQuote } from "./ReferenceLiveQuote";

const GBM_TEX =
  "S_{t+\\Delta t} = S_t \\, \\exp\\!\\Big(\\big(\\mu - \\tfrac{\\sigma^2}{2}\\big)\\,\\Delta t + \\sigma \\sqrt{\\Delta t}\\; Z\\Big)";
const GBM_TEXT = "S(t+Δt) = S(t) × exp((μ − σ²/2) × Δt + σ × √Δt × Z)";

function moveOf(previous: number | undefined, current: number) {
  if (previous === undefined || previous === current) {
    return "unchanged" as const;
  }
  return current > previous ? ("up" as const) : ("down" as const);
}

/**
 * Chapitre 01, le prix (ADR-015 D2, D3) : une trajectoire du modèle GBM du moteur arrive point par
 * point, comme des cotations ; sa formule, avec les vrais paramètres du modèle ; un nouveau tirage
 * la transforme. Connecté, le vrai cours de l'instrument de référence s'affiche à côté.
 */
export function PriceChapter() {
  const { ref, isNear, isVisible } = useChapterVisibility();
  const [seed, setSeed] = useState(0);
  const { path, isLoading, hasError, correlationId, retry } = useDemoPricePath(seed, isNear);
  const { arrived, complete } = usePriceArrival(DEMO_STEPS + 1, isVisible && path !== null);
  const { hasPermission } = useCurrentUser();
  const prices = path?.prices ?? [];
  const lastIndex = Math.min(arrived, prices.length) - 1;
  const last = prices[lastIndex];
  const isComplete = path !== null && arrived >= prices.length;

  return (
    <HomeChapter
      id="le-prix"
      sectionRef={ref}
      lead={
        <>
          <p>
            Un prix naît de milliers d'ordres d'achat et de vente. En mode Simulé, Floorlight le
            fait naître d'un modèle mathématique : le mouvement brownien géométrique.
          </p>
          <p>
            Chaque jour, le prix bouge d'une tendance (la dérive) et d'un choc tiré au hasard,
            d'autant plus fort que la volatilité est grande.
          </p>
        </>
      }
      takeaway="un modèle ne prédit pas le prix : il dessine des trajectoires possibles, toutes différentes, avec la même tendance et la même agitation."
    >
      <DemoFrame
        label="Trajectoire du moteur de marché"
        badge={<DataBadge kind="simulated" />}
        inWords={
          path === null || last === undefined
            ? "la trajectoire se charge."
            : `${String(DEMO_STEPS)} journées de bourse simulées en base 100, avec la dérive (${formatRate(path.drift)}) et la volatilité (${formatRate(path.volatility)}) du modèle de ${path.referenceName} dans le moteur ; jour ${String(lastIndex)} : ${formatNumber(last)}.`
        }
      >
        {isLoading && <Skeleton className="aspect-[600/220] w-full" />}
        {hasError && (
          <ErrorState
            message="La trajectoire n'a pas pu être calculée par le moteur de marché."
            correlationId={correlationId}
            onRetry={retry}
          />
        )}
        {path !== null && last !== undefined && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p className="flex flex-col">
                <span className="text-xs text-text-muted">
                  {/* Largeur fixe : le texte qui suit ne bouge pas quand le jour gagne un chiffre */}
                  Jour{" "}
                  <span className="inline-block w-[3ch] font-numeric">{String(lastIndex)}</span> sur{" "}
                  {String(DEMO_STEPS)} · base 100
                </span>
                <PriceFlash
                  move={moveOf(prices[lastIndex - 1], last)}
                  token={`${String(seed)}-${String(lastIndex)}`}
                  className="font-numeric text-3xl font-medium"
                >
                  {formatNumber(last)}
                </PriceFlash>
              </p>
              <Button
                variant="secondary"
                size="sm"
                icon={<Shuffle size={16} aria-hidden="true" />}
                onClick={() => {
                  complete();
                  setSeed((current) => current + 1);
                }}
              >
                Nouveau tirage
              </Button>
            </div>
            <PricePathChart prices={prices} arrived={arrived} isMorphing={isComplete} />
            <Formula tex={GBM_TEX} plainText={GBM_TEXT} />
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-text-muted">
                  <TermLabel label="Dérive μ" code="drift" />
                </dt>
                <dd className="font-numeric">{formatRate(path.drift)} par an</dd>
              </div>
              <div>
                <dt className="text-text-muted">
                  <TermLabel label="Volatilité σ" code="volatility" />
                </dt>
                <dd className="font-numeric">{formatRate(path.volatility)} par an</dd>
              </div>
              <div>
                <dt className="text-text-muted">Pas Δt et choc Z</dt>
                <dd className="font-numeric">1/252 an · loi normale</dd>
              </div>
            </dl>
            <p className="text-xs text-text-muted">
              Paramètres du modèle de {path.referenceName} ({path.referenceSymbol}) dans le moteur,
              réglables par l'administrateur ; jamais son cours réel, que les conditions des
              fournisseurs interdisent de montrer aux visiteurs.
            </p>
            {hasPermission("market:read") && <ReferenceLiveQuote symbol={path.referenceSymbol} />}
          </div>
        )}
      </DemoFrame>
    </HomeChapter>
  );
}
