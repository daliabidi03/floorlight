import type { DataKind } from "@/shared/ui/DataBadge";

/** Une source d'un chiffre : son nom, ses dates et son site d'origine. */
export interface ProvenanceSource {
  name: string;
  /** Toujours le site d'origine, jamais une page de Floorlight ; absent si la source n'en a pas. */
  url: string | null;
  /** La date de la donnée, déjà écrite : « Donnée du 05/11/2026 », « Année 2024 ». */
  dataNote: string | null;
  /** Le dernier relevé, instant ISO : affiché dans le fuseau du visiteur. */
  retrievedAt: string | null;
  /** « Récupérée le » par défaut ; « Site relu le » pour le site d'une place. */
  retrievedLabel?: string;
}

/** L'origine d'un chiffre de la page d'accueil (ADR-033 D4). */
export interface Provenance {
  /** Une phrase : comment Floorlight calcule ce chiffre. */
  method?: string;
  /** La nature de la donnée quand elle n'est pas une donnée officielle brute (règle d'or 6). */
  kind?: DataKind;
  sources: ProvenanceSource[];
}
