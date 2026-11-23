import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { MoreDetails } from "@/shared/ui/MoreDetails";

/**
 * Les lignes de la fiche qui décrivent le fonctionnement interne (ai-service, `model_card`) :
 * repliées sous « Configuration technique » (EXT-236). Méthode, données, périodes et version
 * restent écrites ; une ligne inconnue est repliée, jamais perdue.
 */
const VISIBLE_FACTS = new Set(["Méthode", "Données", "Entraînement", "Test", "Version"]);

/**
 * La fiche du modèle (EXT-148, EXT-236), son explicabilité et ses limites, dans la colonne de
 * droite : trois panneaux. Tout vient de l'ai-service, pour cet entraînement-là, sauf la phrase qui
 * dit à quoi servent SHAP et LIME (leurs bulles du glossaire sont dans l'explication des décisions).
 */
export function AgentModelCard({ run }: { run: AgentRunResponse }) {
  const facts = run.modelCard ?? [];
  const limits = run.limits ?? [];
  const visible = facts.filter((fact) => VISIBLE_FACTS.has(fact.label));
  const technical = facts.filter((fact) => !VISIBLE_FACTS.has(fact.label));
  return (
    <>
      <Card isPanel title="Fiche du modèle" headingLevel={2}>
        <div className="flex flex-col gap-4">
          <dl className="flex flex-col gap-3">
            {visible.map((fact) => (
              <div key={fact.label} className="flex flex-col gap-0.5">
                <dt className="text-xs font-medium text-text">{fact.label}</dt>
                <dd className="text-sm text-text-muted">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {technical.length > 0 && (
            <MoreDetails label="Configuration technique">
              <dl className="flex flex-col gap-3">
                {technical.map((fact) => (
                  <div key={fact.label} className="flex flex-col gap-0.5">
                    <dt className="text-xs font-medium text-text">{fact.label}</dt>
                    <dd className="text-sm text-text-muted">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </MoreDetails>
          )}
        </div>
      </Card>
      <Card isPanel title="Explicabilité" headingLevel={2}>
        <div className="flex flex-col gap-3">
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex flex-col gap-0.5">
              <dt className="font-medium text-text">SHAP</dt>
              <dd className="text-text-muted">
                Les variables qui ont poussé une décision, et de combien.
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="font-medium text-text">LIME</dt>
              <dd className="text-text-muted">Un second avis, local, qui contrôle le premier.</dd>
            </div>
          </dl>
          <p className="text-xs text-text-muted">
            Choisissez une décision dans le journal pour lire les deux.
          </p>
        </div>
      </Card>
      <Card isPanel title="Ses limites" headingLevel={2}>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-text-muted">
          {limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}
