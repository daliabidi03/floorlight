import { type ReactNode, useId } from "react";

import { formatRate } from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";

/**
 * Les lignes de la fiche qui décrivent le fonctionnement interne (ai-service, `model_card`) :
 * repliées sous « Configuration technique » (EXT-236). Méthode, données, périodes et version
 * restent écrites ; une ligne inconnue est repliée, jamais perdue.
 */
const VISIBLE_FACTS = new Set(["Méthode", "Données", "Entraînement", "Test", "Version"]);

/** Une section titrée du panneau « Analyse du modèle », séparée de la précédente par un filet. */
function AnalysisPart({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0"
    >
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * La fiche du modèle (EXT-148, EXT-236), sous les entraînements dans la colonne de gauche
 * (EXT-236-R2 : la « configuration d'entraînement » de l'image 2) : méthode, données, périodes et
 * version écrites, la configuration technique repliée. Les phrases viennent telles quelles de
 * l'ai-service, pour cet entraînement-là.
 */
export function AgentModelFacts({ run }: { run: AgentRunResponse }) {
  const facts = run.modelCard ?? [];
  const visible = facts.filter((fact) => VISIBLE_FACTS.has(fact.label));
  const technical = facts.filter((fact) => !VISIBLE_FACTS.has(fact.label));
  return (
    <Card isPanel title="Fiche du modèle" headingLevel={2}>
      <div className="flex flex-col gap-4">
        <dl className="flex flex-col gap-3">
          {visible.map((fact) => (
            <div key={fact.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-text-muted">{fact.label}</dt>
              <dd className="text-sm text-text">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {technical.length > 0 && (
          <MoreDetails label="Configuration technique">
            <dl className="flex flex-col gap-3">
              {technical.map((fact) => (
                <div key={fact.label} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-text-muted">{fact.label}</dt>
                  <dd className="text-sm text-text">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </MoreDetails>
        )}
      </div>
    </Card>
  );
}

/**
 * L'analyse du modèle (EXT-148, EXT-236 ; composition de l'image 2, EXT-236-R2) : à droite,
 * l'explicabilité, avec SHAP et LIME séparés (SHAP en barres, le poids moyen de chaque variable sur
 * l'année de test calculé par l'ai-service ; LIME décision par décision dans le journal), puis les
 * limites dans un cadre d'alerte. Tout vient de l'ai-service, pour cet entraînement-là.
 */
export function AgentModelCard({ run }: { run: AgentRunResponse }) {
  const limits = run.limits ?? [];
  return (
    <Card isPanel title="Analyse du modèle" headingLevel={2}>
      <div className="flex flex-col gap-4">
        <AnalysisPart title="Explicabilité">
          {/* SHAP et LIME jamais mélangés : deux blocs, deux méthodes, deux échelles */}
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1 text-sm font-medium text-text">
              <span>SHAP : le poids moyen de chaque variable</span>
              <InfoBubble
                code="shap-value"
                label="Contribution SHAP"
                context="Ici : sur l'année de test, l'effet moyen de chaque variable sur la confiance de l'agent dans l'action qu'il choisit."
              />
            </p>
            <p className="text-xs text-text-muted">
              Sur toute l'année de test, de combien chaque variable a déplacé la confiance de
              l'agent, en moyenne.
            </p>
            {run.importance.length > 0 ? (
              <HorizontalBars
                isStacked
                label="Poids moyen de chaque variable (SHAP)"
                bars={run.importance.map((line) => ({
                  key: line.feature,
                  label: line.label,
                  value: line.effect,
                  valueText: formatRate(line.effect, 1),
                }))}
              />
            ) : (
              <p className="text-sm text-text-muted">Aucun poids calculé pour cet entraînement.</p>
            )}
          </div>
          <div className="flex flex-col gap-1 border-t border-border pt-3">
            <p className="flex items-center gap-1 text-sm font-medium text-text">
              <span>LIME : un second avis, décision par décision</span>
              <InfoBubble
                code="lime"
                label="LIME"
                context="Ici : refait sur chaque changement de position de l'agent, pour contrôler ce que dit SHAP."
              />
            </p>
            <p className="text-xs text-text-muted">
              Il contrôle SHAP sur chaque changement de position : choisissez une décision dans le
              journal pour lire les deux.
            </p>
          </div>
        </AnalysisPart>
        <AnalysisPart title="Ses limites">
          {/* Le cadre d'alerte de la référence : ce que l'agent n'est pas */}
          <ul className="flex list-disc flex-col gap-2 rounded-field border border-loss/40 bg-loss/5 py-3 pr-3 pl-8 text-sm text-text-muted">
            {limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </AnalysisPart>
      </div>
    </Card>
  );
}
