import { useState } from "react";

import { RiskScoreGauge } from "@/features/portfolios/components/RiskScoreGauge";
import { formatMoney, formatRate } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Formula } from "@/shared/ui/Formula";
import { AnimatedNumber } from "@/shared/ui/motion/AnimatedNumber";
import { RangeField } from "@/shared/ui/RangeField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useRiskPreview } from "../hooks/useRiskPreview";
import { DEFAULT_ANNUAL_VOLATILITY, DEMO_CURRENCY, DEMO_PRICE } from "../utils/demo-order";
import { DemoFrame } from "./DemoFrame";
import { HomeChapter } from "./HomeChapter";
import { RiskLamp } from "./RiskLamp";

const DEFAULT_QUANTITY = 300;
const VAR_TEX =
  "\\mathrm{VaR}_{95\\,\\%,\\ 1\\,\\text{j}} = 1{,}64485 \\times \\frac{\\sigma}{\\sqrt{252}} \\times V";
const VAR_TEXT = "VaR 95 % à 1 jour = 1,64485 × σ / √252 × V";

function usd(amount: string) {
  return formatMoney(amount, DEMO_CURRENCY);
}

/**
 * Chapitre 03, le risque (ADR-015 D3, F-RSK-13) : le visiteur bouge la quantité et la volatilité ;
 * core-api recalcule la VaR paramétrique et le feu de risque, avec les limites de la plateforme.
 */
export function RiskChapter() {
  const { ref, isNear } = useChapterVisibility();
  const [quantity, setQuantity] = useState(DEFAULT_QUANTITY);
  const [volatilityPercent, setVolatilityPercent] = useState(DEFAULT_ANNUAL_VOLATILITY * 100);
  const volatility = volatilityPercent / 100;
  const { preview, isLoading, isUpdating, hasError, correlationId, retry } = useRiskPreview(
    quantity,
    volatility,
    isNear,
  );

  return (
    <HomeChapter
      id="le-risque"
      sectionRef={ref}
      lead={
        <>
          <p>
            Le middle office pose une question chaque jour : combien peut-on perdre ? La VaR répond
            avec un niveau de confiance : « 95 % des jours, la perte reste sous ce montant ».
          </p>
          <p>
            Elle grandit avec la taille de la position et la volatilité ; au-delà d'une limite,
            l'ordre est bloqué avant de partir.
          </p>
        </>
      }
      takeaway="doubler la volatilité double la VaR ; mettre trop d'argent sur une seule position allume le feu, même quand l'actif est calme."
    >
      <DemoFrame
        label="Feu de risque et VaR, recalculés par le serveur"
        badge={<DataBadge kind="simulated" />}
        inWords={
          preview === null
            ? "le calcul se prépare."
            : `${String(quantity)} actions à ${usd(String(DEMO_PRICE))} avec une volatilité de ${String(volatilityPercent)} % par an : la position vaut ${usd(preview.positionValue)}, soit ${formatRate(preview.positionWeight, 1)} du portefeuille ; feu ${preview.light === "GREEN" ? "vert" : preview.light === "ORANGE" ? "orange" : "rouge"}, score ${String(preview.score)} sur 100 ; VaR 95 % à 1 jour ${usd(preview.valueAtRisk)} (${formatRate(preview.varRatio, 2)} du capital).`
        }
      >
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <RangeField
              label="Quantité"
              value={quantity}
              min={0}
              max={1000}
              step={10}
              onChange={setQuantity}
              valueText={`${String(quantity)} actions`}
              description={`À ${usd(String(DEMO_PRICE))} l'action.`}
            />
            <RangeField
              label="Volatilité annuelle"
              value={volatilityPercent}
              min={5}
              max={80}
              step={1}
              onChange={setVolatilityPercent}
              valueText={`${String(volatilityPercent)} %`}
              description="L'agitation du prix sur un an."
            />
          </div>
          {isLoading && <Skeleton className="h-64 w-full" />}
          {hasError && (
            <ErrorState
              message="Le feu de risque n'a pas pu être calculé."
              correlationId={correlationId}
              onRetry={retry}
            />
          )}
          {preview !== null && (
            <div aria-busy={isUpdating} className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
                <RiskLamp light={preview.light} />
                <RiskScoreGauge
                  light={preview.light}
                  score={preview.score}
                  note="Repère à 60 : seuil d'avertissement ; 100 : seuil de blocage, comme pour un vrai ordre."
                />
              </div>
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-text-muted">
                    <TermLabel label="VaR 95 % à 1 jour" code="parametric-var" />
                  </dt>
                  <dd className="font-numeric text-xl font-medium">
                    <AnimatedNumber value={preview.valueAtRisk} format={usd} decimals={2} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">Part du capital</dt>
                  <dd className="font-numeric text-xl font-medium">
                    {formatRate(preview.varRatio, 2)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">Valeur de la position</dt>
                  <dd className="font-numeric text-xl font-medium">{usd(preview.positionValue)}</dd>
                </div>
              </dl>
              <Formula tex={VAR_TEX} plainText={VAR_TEXT} />
              <p className="text-center font-numeric text-sm text-text-muted">
                {/* Le quantile exact de la loi normale, celui du calcul : avec 1,645, le résultat
                écrit à côté ne se retrouvait pas à la main (EXT-241, V-32) */}
                1,64485 × {String(volatilityPercent)} % / √252 × {usd(preview.positionValue)} ={" "}
                <span className="text-text">{usd(preview.valueAtRisk)}</span>
              </p>
              <ul
                aria-label="Raisons du feu de risque"
                className="flex list-disc flex-col gap-1 pl-5 text-sm"
              >
                {preview.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p className="text-xs text-text-muted">
                Capital de démonstration : {usd(preview.capital)}. Loi normale et rendement moyen
                nul sur un jour : la VaR paramétrique sous-estime les krachs.
              </p>
            </div>
          )}
        </div>
      </DemoFrame>
    </HomeChapter>
  );
}
