import { ChevronRight } from "lucide-react";

import { PageHeader } from "@/shared/ui/PageHeader";

import { DaliChat } from "./DaliChat";

/**
 * Ce que Dali sait faire, et ce qu'il ne fait jamais (EXT-151) : une phrase courte par point
 * (règle 1, EXT-87). Les langues comprises sont dites une fois, dans l'accueil de la conversation.
 */
const CAN = [
  "Expliquer un mot, une mesure ou une formule, avec sa source.",
  "Lire la page ouverte : ses blocs, ses données, ses sources.",
  "Montrer vos chiffres : portefeuilles, ordres en attente, progression.",
];
const NEVER = [
  "Donner un conseil d'achat, de vente ou de placement.",
  "Prédire un prix.",
  "Inventer un chiffre : il cite sa source ou dit qu'il ne sait pas.",
  "Lire les données d'un autre compte.",
];

/**
 * Dali en plein écran (EXT-151) : la conversation sur toute la largeur, et à côté ce qu'il sait
 * faire. Ses conversations restent celles du panneau.
 */
export function DaliPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Assistant Dali" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section
          aria-label="Dali, l'assistant du site"
          className="flex h-[min(44rem,max(24rem,calc(100dvh-23rem)))] flex-col rounded-card border border-border bg-surface-1 text-text lg:h-[min(44rem,max(24rem,calc(100dvh-21rem)))]"
        >
          <DaliChat isFullPage />
        </section>
        <aside aria-label="Ce que Dali sait faire" className="flex flex-col gap-4 text-sm">
          {/* Les questions proposées le montrent déjà : la liste est repliée (EXT-243, 120 mots au
              premier écran) ; ce qu'il ne fait jamais reste toujours visible */}
          <details className="group">
            <summary className="inline-flex min-h-6 cursor-pointer items-center gap-1 font-medium text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <ChevronRight
                size={16}
                aria-hidden="true"
                className="transition-transform group-open:rotate-90 motion-reduce:transition-none"
              />
              Ce qu&apos;il fait
            </summary>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-text-muted">
              {CAN.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
          <div className="flex flex-col gap-2">
            <h2 className="font-medium text-text">Ce qu&apos;il ne fait jamais</h2>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-text-muted">
              {NEVER.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
