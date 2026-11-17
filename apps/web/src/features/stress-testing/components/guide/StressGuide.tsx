import type { ReactNode } from "react";

import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressGuide } from "../../hooks/useStressGuide";
import { StressTransparency } from "../StressTransparency";
import { GuideAnswers } from "./GuideAnswers";
import { GuideBanks } from "./GuideBanks";
import { GuideChainDiagram } from "./GuideChainDiagram";
import { GuideIndicators } from "./GuideIndicators";
import { GuideModels } from "./GuideModels";
import { GuideScenarios } from "./GuideScenarios";
import { GuideSources } from "./GuideSources";
import { GuideVariables } from "./GuideVariables";

const SECTIONS = [
  { id: "guide-pourquoi", title: "Pourquoi" },
  { id: "guide-calcul", title: "Le calcul" },
  { id: "guide-indicateurs", title: "Indicateurs" },
  { id: "guide-variables", title: "Variables" },
  { id: "guide-scenarios", title: "Scénarios" },
  { id: "guide-donnees", title: "Données" },
  { id: "guide-banques", title: "Banques" },
  { id: "guide-modeles", title: "Modèles" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

function GuideSection({
  id,
  title,
  lead,
  children,
}: {
  id: SectionId;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex scroll-mt-28 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-xl">
          {title}
        </h2>
        {lead !== undefined && <p className="max-w-3xl text-sm text-text-muted">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * « Comprendre » (EXT-69) : le stress testing répond lui-même à chaque question qu'on peut se
 * poser, avec des schémas et peu de texte. Tout vient du risk-lab : les seuils en vigueur, les
 * scénarios en service, les vraies années, les coefficients appris.
 */
export function StressGuide() {
  const { guide, problem, retry } = useStressGuide();
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (guide === null) {
    return <Skeleton className="h-[60rem] w-full" />;
  }
  const units = Object.fromEntries(guide.variables.map((item) => [item.variable, item.unit]));
  return (
    <div className="flex flex-col gap-12">
      {/* Tout dire sur la page même, avant le détail (EXT-137) */}
      <StressTransparency guide={guide} />
      <nav aria-label="Parties du guide">
        {/* Sur téléphone, une seule rangée qui défile : le guide commence tout de suite */}
        <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
          {SECTIONS.map(({ id, title }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm whitespace-nowrap text-text-muted hover:border-text-muted hover:text-text"
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <GuideSection id="guide-pourquoi" title="Pourquoi un stress test">
        <GuideAnswers answers={guide.purpose} />
      </GuideSection>
      <GuideSection
        id="guide-calcul"
        title="Le calcul, en quatre étapes"
        lead={`Les bilans de fin ${String(guide.baseYear)}, puis ${guide.years.join(", ")} sous le scénario.`}
      >
        <GuideChainDiagram steps={guide.chain} />
      </GuideSection>
      <GuideSection
        id="guide-indicateurs"
        title="Les sept indicateurs"
        lead="Ce que chacun mesure, pourquoi il est là, ses seuils et leur origine."
      >
        <GuideIndicators indicators={guide.indicators} baseYear={guide.baseYear} />
      </GuideSection>
      <GuideSection
        id="guide-variables"
        title="Les variables d'un scénario"
        lead="Chaque variable s'écarte de sa trajectoire normale ; voici ce qu'elle touche."
      >
        <GuideVariables variables={guide.variables} />
      </GuideSection>
      <GuideSection
        id="guide-scenarios"
        title="Les scénarios et leurs chiffres"
        lead="Les variables de chacun, année par année, et d'où viennent ses valeurs."
      >
        <GuideScenarios scenarios={guide.scenarios} units={units} />
      </GuideSection>
      <GuideSection id="guide-donnees" title="Les données et leurs sources">
        <GuideAnswers answers={guide.data} columns={3} />
        <GuideSources sources={guide.sources} />
      </GuideSection>
      <GuideSection id="guide-banques" title="Le choix des banques">
        <GuideBanks banks={guide.banks} />
      </GuideSection>
      <GuideSection id="guide-modeles" title="Les modèles">
        <GuideModels answers={guide.models} sensitivity={guide.sensitivity} />
        <ul className="flex flex-col gap-1 border-t border-border pt-3 text-sm text-text-muted">
          {guide.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </GuideSection>
    </div>
  );
}
