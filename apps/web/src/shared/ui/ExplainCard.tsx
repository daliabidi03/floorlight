import { useState, type ReactNode } from "react";

import { signedText } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { Card } from "./Card";

import { DivergingBars, type DivergingTone } from "./charts/DivergingBars";
import { HorizontalBars } from "./charts/HorizontalBars";
import { SegmentedControl } from "./SegmentedControl";
import { TakeawayLine } from "./TakeawayLine";
import { TermLabel } from "./TermLabel";

export interface ExplainContribution {
  key: string;
  label: string;
  /** Valeur de la variable pour cette prédiction, déjà écrite (« 54,2 », « +1,3 % »). */
  valueText: string;
  /** Part signée de la sortie due à la variable (SHAP). */
  contribution: number;
}

export interface ExplainImportance {
  key: string;
  label: string;
  /** Poids moyen de la variable dans les sorties du modèle (moyenne des |SHAP|). */
  importance: number;
}

export interface ExplainCheckWeight {
  key: string;
  label: string;
  /** Poids signé d'une méthode de vérification (LIME). */
  weight: number;
}

interface ExplainCardProps {
  title?: string;
  /** L'explication en français simple, écrite par le service. */
  sentence: string;
  /** Comment l'explication est calculée (« SHAP exact sur les arbres… »). */
  method: string;
  /** Ce que le modèle sort (« Rendement logarithmique prévu sur 5 séances »). */
  outputLabel: string;
  outputGlossaryCode: GlossaryCode;
  baseValue: number;
  output: number;
  /** Écrit une sortie, une valeur de base ou une contribution (même unité). */
  formatOutput: (value: number) => string;
  /** Écrit une contribution quand son unité diffère de la sortie : « +1,2 pts » pour un taux. */
  formatContribution?: (value: number) => string;
  contributions: ExplainContribution[];
  globalImportance: ExplainImportance[];
  checkWeights?: ExplainCheckWeight[];
  /** Le niveau de confiance de la sortie (intervalle, couverture), sous la phrase. */
  confidence?: ReactNode;
  /** Ce qui est expliqué (« Cette prédiction », « Cette séance »). */
  localLabel?: string;
  /** Neutre quand une contribution ne pousse ni vers un gain ni vers une perte. */
  barTone?: DivergingTone;
  /** Ce que sont les lignes du tableau (« Variable », « Ligne »). */
  rowHeading?: string;
  /** Le terme qui dit d'où viennent ces lignes (les variables du modèle, EXT-73). */
  rowGlossaryCode?: GlossaryCode;
  /** Ce que dit la colonne de valeur (« Valeur ce jour-là », « Part du capital »). */
  valueHeading?: string;
}

type Scope = "local" | "global";

const GLOBAL_LABEL = "Le modèle en général";
/** Au-delà, les variables restantes pèsent trop peu pour être lues sur le graphique. */
const MAX_BARS = 8;

/** La clé de l'élément au plus grand poids, en valeur absolue ; aucune si tous pèsent zéro. */
function strongestKey<T>(
  items: T[],
  weightOf: (item: T) => number,
  keyOf: (item: T) => string,
): string | null {
  const [strongest] = [...items].sort(
    (first, second) => Math.abs(weightOf(second)) - Math.abs(weightOf(first)),
  );
  return strongest !== undefined && weightOf(strongest) !== 0 ? keyOf(strongest) : null;
}

/**
 * Carte d'explication IA (XAI-INT, XAI-VIS, docs/02 §5.7) : la phrase, le graphique des
 * contributions, le tableau qui le détaille et le niveau de confiance. La bascule passe de
 * « cette prédiction » (contributions signées : local) au « modèle en général » (importance
 * moyenne : global). LIME, en complément, dit s'il désigne la même variable principale que SHAP.
 */
export function ExplainCard({
  title = "Pourquoi cette prévision ?",
  sentence,
  method,
  outputLabel,
  outputGlossaryCode,
  baseValue,
  output,
  formatOutput,
  formatContribution = formatOutput,
  contributions,
  globalImportance,
  checkWeights = [],
  confidence,
  localLabel = "Cette prédiction",
  barTone = "gainLoss",
  rowHeading = "Variable",
  rowGlossaryCode,
  valueHeading = "Valeur ce jour-là",
}: ExplainCardProps) {
  const [scope, setScope] = useState<Scope>("local");
  const shown = contributions.slice(0, MAX_BARS);
  const topShap = strongestKey(
    contributions,
    (item) => item.contribution,
    (item) => item.key,
  );
  const topCheck = strongestKey(
    checkWeights,
    (item) => item.weight,
    (item) => item.key,
  );
  const topCheckLabel = checkWeights.find((item) => item.key === topCheck)?.label;
  const ranked = [...globalImportance].sort(
    (first, second) => second.importance - first.importance,
  );
  const [first, second] = ranked;

  return (
    <Card
      title={title}
      headingLevel={3}
      actions={
        <SegmentedControl
          label="Portée de l'explication"
          value={scope}
          options={[
            { value: "local", label: localLabel },
            { value: "global", label: GLOBAL_LABEL },
          ]}
          onChange={setScope}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-base text-text">{sentence}</p>
        {confidence}
        {scope === "local" ? (
          <>
            <p className="text-sm text-text-muted">
              <TermLabel label={outputLabel} code={outputGlossaryCode} /> : valeur de base{" "}
              <span className="font-numeric text-text">{formatOutput(baseValue)}</span>, plus la
              somme des contributions, donne{" "}
              <span className="font-numeric text-text">{formatOutput(output)}</span>.
            </p>
            <DivergingBars
              label="Contribution de chaque variable à cette prédiction"
              tone={barTone}
              bars={shown.map((item) => ({
                key: item.key,
                label: item.label,
                // Une contribution écrite « 0,00 » ne pèse rien à cette précision : pas de barre
                value: /[1-9]/.test(formatContribution(item.contribution)) ? item.contribution : 0,
                valueText: signedText(formatContribution(item.contribution), item.contribution),
              }))}
            />
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Détail des contributions de cette prédiction</caption>
                <thead>
                  <tr className="border-b border-border text-left text-text-muted">
                    <th scope="col" className="py-2 font-medium">
                      {rowGlossaryCode === undefined ? (
                        rowHeading
                      ) : (
                        <TermLabel label={rowHeading} code={rowGlossaryCode} />
                      )}
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      {valueHeading}
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      <TermLabel label="Contribution" code="shap-value" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {contributions.map((item) => (
                    <tr key={item.key} className="border-b border-border last:border-0">
                      <th scope="row" className="py-2 text-left font-normal text-text">
                        {item.label}
                      </th>
                      <td className="py-2 text-right font-numeric text-text-muted">
                        {item.valueText}
                      </td>
                      <td className="py-2 text-right font-numeric text-text">
                        {signedText(formatContribution(item.contribution), item.contribution)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {topShap !== null && topCheck !== null && (
              <TakeawayLine>
                {topShap === topCheck ? (
                  <>
                    <TermLabel label="LIME" code="lime" /> désigne la même variable principale que
                    SHAP : l'explication est solide.
                  </>
                ) : (
                  <>
                    <TermLabel label="LIME" code="lime" /> met plutôt en avant « {topCheckLabel} » :
                    l'explication de cette prédiction est à lire avec prudence.
                  </>
                )}
              </TakeawayLine>
            )}
          </>
        ) : first !== undefined && first.importance > 0 ? (
          <>
            <HorizontalBars
              label="Importance moyenne de chaque variable pour le modèle"
              bars={ranked.slice(0, MAX_BARS).map((item) => ({
                key: item.key,
                label: item.label,
                value: item.importance,
                valueText: formatContribution(item.importance).replace(/^\+/, ""),
              }))}
            />
            <TakeawayLine>
              En général, le modèle regarde surtout « {first.label} »
              {second !== undefined && second.importance > 0 ? (
                <>, puis « {second.label} »</>
              ) : null}
              . <TermLabel label="Importance des variables" code="feature-importance" /> : moyenne
              des contributions sur l'entraînement, sans leur signe.
            </TakeawayLine>
          </>
        ) : (
          <p className="text-sm text-text-muted">
            Ce modèle n'utilise pas de variables : il n'a pas d'importance à montrer.
          </p>
        )}
        {/* La phrase de la méthode vient du service : son point final n'est pas doublé */}
        <p className="text-xs text-text-muted">Méthode : {method.replace(/\.$/, "")}.</p>
      </div>
    </Card>
  );
}
