import { type Access, canAccess } from "./access";

import { matchedPattern } from "@/shared/lib/route-patterns";

/** Un mode d'emploi, et la permission sans laquelle il ne s'adresse pas au lecteur. */
interface StepsVariant {
  /** Absente : le mode d'emploi de tous ceux qui ouvrent la page. */
  permission?: Access;
  steps: readonly string[];
}

/**
 * « Comment faire », sous le titre des pages Analyse et IA, Formation et Risques (EXT-250) : deux ou
 * trois gestes, dans l'ordre, en mots de tous les jours. Une seule source, comme les objectifs de
 * page (`shared/lib/page-purposes.ts`). Quand les rôles n'y font pas la même chose, la première variante dont
 * le lecteur a la permission est la sienne.
 */
export const PAGE_STEPS: Record<string, readonly StepsVariant[]> = {
  "/strategies": [
    {
      steps: [
        "Choisissez un actif et des stratégies",
        "Lancez le test sur le passé",
        "Comparez avec « acheter et garder »",
      ],
    },
  ],
  "/ai-agent": [
    {
      steps: [
        "Choisissez un actif et entraînez l'agent",
        "Voyez s'il bat « acheter et garder »",
        "Lisez pourquoi il achète ou vend",
      ],
    },
  ],
  "/my-analyses": [
    {
      steps: [
        "Cliquez sur une analyse pour la résumer",
        "Rouvrez-la telle qu'elle a été calculée",
        "Exportez la liste",
      ],
    },
  ],
  "/structuring": [
    {
      permission: "structuring:manage",
      steps: [
        "Construisez un modèle : des actifs et leurs parts",
        "Vérifiez son risque",
        "Publiez-le pour les traders",
      ],
    },
    {
      steps: [
        "Ouvrez un modèle publié",
        "Regardez ses parts et son risque",
        "Inspirez-vous-en pour votre portefeuille",
      ],
    },
  ],
  "/academy": [
    {
      steps: [
        "Lisez une leçon courte",
        "Répondez au quiz, corrigé et expliqué",
        "Essayez sur les vrais écrans",
      ],
    },
  ],
  "/game-room": [
    {
      steps: [
        "Choisissez un niveau ouvert",
        "Achetez et vendez pendant la crise",
        "Finissez en gain, sans dépasser la perte maximale",
      ],
    },
  ],
  "/arena": [
    {
      permission: "arena:compete",
      steps: [
        "Inscrivez-vous à un concours",
        "Tradez avec le capital du concours",
        "Gagnez sans grosse chute pour monter au classement",
      ],
    },
    {
      steps: [
        "Créez un concours : dates, capital, règles",
        "Les apprenants s'y inscrivent",
        "Suivez le classement",
      ],
    },
  ],
  "/academy/learners": [
    {
      steps: [
        "Repérez qui décroche",
        "Ouvrez sa fiche pour voir où il bloque",
        "Donnez un devoir à la classe",
      ],
    },
  ],
  "/stress-testing": [
    {
      steps: [
        "Choisissez une banque et une crise",
        "Lancez le test",
        "Lisez si elle résiste, et pourquoi",
      ],
    },
  ],
  "/stress-testing/published": [
    {
      steps: [
        "Choisissez un test publié",
        "Lisez si la banque résiste",
        "Voyez ce qui lui coûte le plus",
      ],
    },
  ],
  "/stress-testing/scenarios-and-thresholds": [
    {
      permission: "stress_scenario:manage",
      steps: [
        "Réglez les seuils orange et rouge",
        "Publiez une crise pour les analystes",
        "Archivez celles qui ne servent plus",
      ],
    },
    {
      steps: ["Voyez quand une banque passe au rouge", "Cherchez une crise et ce qu'elle change"],
    },
  ],
  "/actuarial": [
    {
      steps: [
        "Choisissez ou créez un produit",
        "Calculez son prix dans Tarification",
        "Vérifiez le bénéfice, puis l'argent à garder",
      ],
    },
  ],
};

/** Le mode d'emploi de la page pour ce lecteur ; null quand elle n'en a pas. */
export function pageStepsOf(
  pathname: string,
  hasPermission: (permission: string) => boolean,
): readonly string[] | null {
  const pattern = matchedPattern(pathname, Object.keys(PAGE_STEPS));
  const variants = pattern === null ? [] : (PAGE_STEPS[pattern] ?? []);
  return variants.find((variant) => canAccess(variant.permission, hasPermission))?.steps ?? null;
}
