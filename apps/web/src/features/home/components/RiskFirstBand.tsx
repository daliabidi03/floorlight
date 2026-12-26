import { useState } from "react";

import { formatMoney, formatRate } from "@/shared/i18n/format";
import type { RiskPreviewResponseLight } from "@/shared/lib/api/generated/core-api";
import { CapitalTower } from "@/shared/ui/CapitalTower";
import { DataBadge } from "@/shared/ui/DataBadge";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useRiskPreview } from "../hooks/useRiskPreview";
import { DEFAULT_ANNUAL_VOLATILITY, DEMO_CURRENCY, DEMO_PRICE } from "../utils/demo-order";
import { RISK_FIRST_LEDE, RISK_FIRST_TITLE, RISK_QUANTITIES } from "../utils/home-content";
import { revealProps } from "../utils/reveal";
import { BandRule } from "./BandRule";
import { Words } from "./Words";

const NOT_KNOWN = "—";
const LIGHT_WORDS: Record<RiskPreviewResponseLight, string> = {
  GREEN: "Feu vert",
  ORANGE: "Feu orange",
  RED: "Feu rouge",
};

/**
 * L'essai (EXT-244) : ce que Floorlight fait et que les autres simulateurs ne font pas, le feu de
 * risque avant d'acheter, calculé par core-api (F-RSK-13) sur une action fictive. La place de la
 * réponse est réservée : rien ne bouge à son arrivée.
 */
export function RiskFirstBand() {
  const { ref, isNear, isVisible } = useChapterVisibility();
  const [quantity, setQuantity] = useState<number>(RISK_QUANTITIES[1]);
  const { preview, isUpdating, hasError, retry } = useRiskPreview(
    quantity,
    DEFAULT_ANNUAL_VOLATILITY,
    isNear,
  );
  const limit =
    preview?.positionBlockingThreshold == null ? null : Number(preview.positionBlockingThreshold);
  return (
    <section ref={ref} aria-labelledby="home-risk" className="d-band d-band--paper">
      <div className="d-band__inner">
        <BandRule />
        <div className="d-risk">
          <div className="d-risk__head">
            <Words as="h2" id="home-risk" className="d-title" parts={RISK_FIRST_TITLE} />
            <Words className="d-lede" parts={[{ text: RISK_FIRST_LEDE }]} />
          </div>
          <div className="d-risk__demo" {...revealProps(0)}>
            <div className="d-risk__question">
              <h3 id="home-risk-demo" className="d-column__title">
                Combien d'actions achetez-vous ?
              </h3>
              <DataBadge kind="simulated" loadsDefinition={isVisible} />
            </div>
            <div role="group" aria-labelledby="home-risk-demo" className="d-risk__choices">
              {RISK_QUANTITIES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={choice === quantity}
                  className="d-risk__choice"
                  onClick={() => {
                    setQuantity(choice);
                  }}
                >
                  {choice}
                </button>
              ))}
            </div>
            <div className="d-risk__answer" aria-live="polite" aria-busy={isUpdating}>
              <CapitalTower
                before={0}
                after={Number(preview?.positionWeight ?? 0)}
                limit={limit}
                light={preview?.light ?? null}
                className="w-24 sm:w-32"
              />
              <div>
                <p className="d-risk__light">
                  {preview === null ? NOT_KNOWN : LIGHT_WORDS[preview.light]}
                </p>
                <p>
                  {preview === null
                    ? NOT_KNOWN
                    : `Position de ${formatMoney(preview.positionValue, DEMO_CURRENCY)}, soit ${formatRate(preview.positionWeight, 0)} du capital.`}
                </p>
                <p>
                  {preview === null
                    ? NOT_KNOWN
                    : `95 % des jours, la perte reste sous ${formatMoney(preview.valueAtRisk, DEMO_CURRENCY)}.`}
                </p>
                <p className="d-risk__floors">
                  Un étage = 10 % du capital.
                  {limit !== null && ` Pointillés : limite de ${formatRate(limit, 0)}.`}
                </p>
              </div>
            </div>
            <p className="d-risk__note">
              {hasError ? (
                <span role="status">
                  Le feu de risque n'a pas pu être calculé.{" "}
                  <button type="button" className="d-table__retry" onClick={retry}>
                    Réessayer
                  </button>
                </span>
              ) : (
                `Action fictive à ${formatMoney(String(DEMO_PRICE), DEMO_CURRENCY)}, volatilité de ${formatRate(String(DEFAULT_ANNUAL_VOLATILITY), 0)} par an.`
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
