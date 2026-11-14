import { m, useReducedMotion } from "motion/react";
import { Send } from "lucide-react";
import { useEffect, useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { LIGHT_LABELS } from "@/features/portfolios/utils/limit-labels";
import { formatMoney, formatNumber, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DURATION, EASE } from "@/shared/ui/motion/motion-tokens";
import { RangeField } from "@/shared/ui/RangeField";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { type DemoOrderOutcome, useDemoOrder } from "../hooks/useDemoOrder";
import { useDemoPricePath } from "../hooks/useDemoPricePath";
import { useOrderStages } from "../hooks/useOrderStages";
import { DEFAULT_ANNUAL_VOLATILITY, DEMO_CURRENCY, DEMO_PRICE } from "../utils/demo-order";
import { DemoFrame } from "./DemoFrame";
import { HomeChapter } from "./HomeChapter";
import { OrderLifeDiagram } from "./OrderLifeDiagram";
import { OrderStation, type StationState } from "./OrderStation";

const STAGE_COUNT = 4;
const DEFAULT_QUANTITY = 100;

function usd(amount: string) {
  return formatMoney(amount, DEMO_CURRENCY);
}

function stateOf(station: number, stage: number, lastStage: number): StationState {
  if (station <= stage) {
    return "reached";
  }
  return station > lastStage ? "skipped" : "waiting";
}

/** L'ordre en mots, avec les chiffres de l'API (alternative textuelle du chapitre). */
function orderInWords(outcome: DemoOrderOutcome | null): string {
  if (outcome === null) {
    return "aucun ordre passé pour l'instant.";
  }
  const { risk, execution, quantity } = outcome;
  const light = `${LIGHT_LABELS[risk.light].toLowerCase()} (score ${String(risk.score)} sur 100)`;
  if (execution === null) {
    return `achat de ${String(quantity)} actions : feu ${light}, l'ordre est bloqué par le contrôle du risque et n'est pas exécuté.`;
  }
  const { portfolio } = execution;
  return `achat de ${String(quantity)} actions : feu ${light} ; exécuté à ${usd(execution.executedPrice)}, dont ${usd(execution.spreadCost)} de fourchette, ${usd(execution.impactCost)} de glissement et ${usd(execution.commission)} de frais ; liquidités ${usd(portfolio.cashBefore)} → ${usd(portfolio.cashAfter)} ; P&L latent ${usd(portfolio.unrealizedPnl)}.`;
}

/**
 * Chapitre 03, la vie d'un ordre (EXT-97) : ses six étapes dans les trois bureaux, puis le chemin
 * d'un vrai ordre dans Floorlight (ADR-015 D3, D4), avec les chiffres de l'API : le ticket, le
 * contrôle du risque de core-api, l'exécution par le modèle unique (fourchette, glissement, frais),
 * puis le portefeuille de démonstration.
 */
export function OrderChapter() {
  const { ref, isNear } = useChapterVisibility();
  const isReduced = useReducedMotion() === true;
  const [quantity, setQuantity] = useState(DEFAULT_QUANTITY);
  const { path } = useDemoPricePath(0, isNear);
  const volatility = path?.volatility ?? DEFAULT_ANNUAL_VOLATILITY;
  const { outcome, isPlacing, problem, place } = useDemoOrder();
  const lastStage = outcome === null ? 0 : outcome.execution === null ? 2 : STAGE_COUNT;
  const stage = useOrderStages(outcome, lastStage);

  // Un premier ordre est passé quand le chapitre approche : le visiteur voit tout de suite le chemin
  useEffect(() => {
    if (isNear && path !== null && outcome === null && !isPlacing && problem === null) {
      place(DEFAULT_QUANTITY, path.volatility);
    }
  }, [isNear, path, outcome, isPlacing, problem, place]);

  const execution = outcome?.execution ?? null;
  const canPlace = !isPlacing && path !== null;
  return (
    <HomeChapter
      id="l-ordre"
      sectionRef={ref}
      isWide
      lead={
        <>
          <p>
            Un ordre traverse les trois bureaux : demandé, contrôlé, exécuté, confirmé, réglé, puis
            suivi.
          </p>
          <p>
            Il ne s'exécute jamais exactement au dernier prix : la fourchette, le glissement et les
            frais s'ajoutent. Essayez ci-dessous, avec le modèle d'exécution de Floorlight.
          </p>
        </>
      }
      takeaway="dès l'achat, une position perd un peu : c'est le coût de passage de l'ordre, la fourchette, le glissement et les frais."
    >
      <div className="mb-8">
        <OrderLifeDiagram />
      </div>
      <DemoFrame
        label="Chemin d'un ordre au marché"
        badge={<DataBadge kind="simulated" />}
        inWords={orderInWords(outcome)}
      >
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_auto]">
            <RangeField
              label="Quantité à acheter"
              value={quantity}
              min={10}
              max={1000}
              step={10}
              onChange={setQuantity}
              valueText={`${String(quantity)} actions`}
              description={`Action de démonstration à ${usd(String(DEMO_PRICE))}, dans un portefeuille de démonstration sans position. Essayez une grosse quantité : le contrôle du risque peut bloquer l'ordre.`}
            />
            <Button
              icon={<Send size={18} aria-hidden="true" />}
              // Le bouton garde le focus pendant l'ordre : au clavier, on ne perd pas sa place
              aria-disabled={!canPlace}
              onClick={() => {
                if (canPlace) {
                  place(quantity, volatility);
                }
              }}
            >
              Passer l'ordre
            </Button>
          </div>
          {problem !== null && (
            <ProblemNotice problem={problem} title="Ordre de démonstration impossible" />
          )}
          <div className="relative">
            {/* Le trait qui relie les étapes se remplit jusqu'à l'étape atteinte */}
            <div
              aria-hidden="true"
              className="absolute top-7 right-[12.5%] left-[12.5%] hidden h-px bg-border md:block"
            >
              <m.div
                className="h-px origin-left bg-accent"
                animate={{ scaleX: Math.max(0, stage - 1) / (STAGE_COUNT - 1) }}
                transition={{
                  duration: isReduced ? 0 : DURATION.ample,
                  ease: [...EASE.emphasized],
                }}
              />
            </div>
            <ol
              aria-label="Étapes de l'ordre"
              className="relative grid grid-cols-1 gap-3 md:grid-cols-4"
            >
              <OrderStation
                number={1}
                title="Ticket"
                state={stateOf(1, stage, lastStage)}
                isCurrent={stage === 1}
                skippedText="en attente"
              >
                <p>
                  <TermLabel label="Achat au marché" code="market-order" />
                </p>
                <p className="font-numeric">
                  {outcome === null ? "" : `${String(outcome.quantity)} actions`}
                </p>
                <p className="text-text-muted">dernier prix {usd(String(DEMO_PRICE))}</p>
              </OrderStation>
              <OrderStation
                number={2}
                title="Contrôle du risque"
                state={stateOf(2, stage, lastStage)}
                isCurrent={stage === 2}
                skippedText="en attente"
              >
                {outcome !== null && (
                  <>
                    <p
                      className={classNames(
                        "font-semibold",
                        outcome.risk.light === "GREEN" && "text-gain-text",
                        outcome.risk.light === "ORANGE" && "text-warning-text",
                        outcome.risk.light === "RED" && "text-loss-text",
                      )}
                    >
                      {LIGHT_LABELS[outcome.risk.light]} · {String(outcome.risk.score)} sur 100
                    </p>
                    <p className="text-text-muted">
                      part du portefeuille {formatRate(outcome.risk.positionWeight, 1)}
                    </p>
                    <p className="text-text-muted">
                      VaR 95 % à 1 jour {usd(outcome.risk.valueAtRisk)}
                    </p>
                    {outcome.execution === null && (
                      <p className="text-loss-text">{outcome.risk.reasons[0]}</p>
                    )}
                  </>
                )}
              </OrderStation>
              <OrderStation
                number={3}
                title="Exécution"
                state={stateOf(3, stage, lastStage)}
                isCurrent={stage === 3}
                skippedText="non exécuté : l'ordre est bloqué"
              >
                {execution !== null && (
                  <>
                    <p className="font-numeric">
                      <TermLabel label="Acheteur / vendeur" code="bid-ask-spread" />{" "}
                      {formatNumber(execution.bid, 3)} / {formatNumber(execution.ask, 3)}
                    </p>
                    <p className="font-semibold">exécuté à {usd(execution.executedPrice)}</p>
                    <p className="text-text-muted">
                      fourchette {usd(execution.spreadCost)} ·{" "}
                      <TermLabel label="glissement" code="slippage" /> {usd(execution.impactCost)}
                    </p>
                    <p className="text-text-muted">
                      <TermLabel label="frais" code="brokerage-fee" /> {usd(execution.commission)}
                    </p>
                  </>
                )}
              </OrderStation>
              <OrderStation
                number={4}
                title="Portefeuille"
                state={stateOf(4, stage, lastStage)}
                isCurrent={stage === 4}
                skippedText="inchangé"
              >
                {execution !== null && (
                  <>
                    <p className="font-numeric">
                      {usd(execution.portfolio.cashBefore)} → {usd(execution.portfolio.cashAfter)}
                    </p>
                    <p className="text-text-muted">
                      {formatPlainNumber(execution.portfolio.quantity, 0)} actions, valeur{" "}
                      {usd(execution.portfolio.positionValue)}
                    </p>
                    <p
                      className={classNames(
                        "font-numeric font-semibold",
                        Number(execution.portfolio.unrealizedPnl) < 0
                          ? "text-loss-text"
                          : "text-gain-text",
                      )}
                    >
                      <TermLabel label="P&L latent" code="unrealized-pnl" />{" "}
                      {usd(execution.portfolio.unrealizedPnl)}
                    </p>
                  </>
                )}
              </OrderStation>
            </ol>
          </div>
          <p className="text-xs text-text-muted">
            Même modèle d'exécution que les vrais ordres, avec les paramètres des actions réglés par
            l'administrateur ; seule différence, la démonstration ne tient pas compte des horaires
            de séance.
          </p>
        </div>
      </DemoFrame>
    </HomeChapter>
  );
}
