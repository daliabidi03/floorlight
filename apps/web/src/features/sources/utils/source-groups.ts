import type { PublicSourceResponse } from "@/shared/lib/api/generated/market-engine";

export interface SourceGroup {
  kind: string;
  title: string;
  /** Ce que ces sources ont en commun, en une phrase. */
  summary: string;
  sources: PublicSourceResponse[];
}

/** L'ancre d'une nature de sources sur la page « Sources » (destination d'un lien « source »). */
export function sourceGroupAnchor(kind: string): string {
  return `groupe-${kind.toLowerCase()}`;
}

/** L'ordre de lecture : d'abord les prix, puis ce qui les explique, enfin ce que Floorlight calcule. */
const GROUPS: Omit<SourceGroup, "sources">[] = [
  {
    kind: "PROVIDER",
    title: "Cours en séance",
    summary: "Les fournisseurs des prix du mode Réel différé.",
  },
  {
    kind: "MACRO",
    title: "Statistiques officielles",
    summary: "Taux directeurs, inflation, croissance et chômage, publiés par les institutions.",
  },
  {
    kind: "DATASET",
    title: "Jeux de données",
    summary: "Courbes des taux, comptes des sociétés, calendriers et historiques.",
  },
  {
    kind: "RSS",
    title: "Actualités",
    summary: "Les titres et leurs liens, jamais le texte des articles.",
  },
  {
    kind: "MODEL",
    title: "Calculs de Floorlight",
    summary: "Ce que la plateforme produit elle-même, toujours signalé par un badge.",
  },
  {
    kind: "EDITORIAL",
    title: "Textes pédagogiques",
    summary: "Les leçons, le glossaire et les descriptions des instruments.",
  },
];

/** Les sources rangées par nature, dans l'ordre de lecture ; une nature inconnue va à la fin. */
export function groupSources(sources: PublicSourceResponse[]): SourceGroup[] {
  const known = new Set(GROUPS.map((group) => group.kind));
  const groups = GROUPS.map((group) => ({
    ...group,
    sources: sources.filter((source) => source.kind === group.kind),
  }));
  const others = sources.filter((source) => !known.has(source.kind));
  if (others.length > 0) {
    groups.push({
      kind: "OTHER",
      title: "Autres sources",
      summary: "Sources citées par un écran particulier.",
      sources: others,
    });
  }
  return groups.filter((group) => group.sources.length > 0);
}
