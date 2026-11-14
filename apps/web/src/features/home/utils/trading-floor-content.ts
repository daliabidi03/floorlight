import type { ArchiveSlug } from "@/shared/lib/archive-images";

/**
 * Les textes du récit « Comment fonctionne une salle de marché » (EXT-97) : une vraie salle, ses
 * trois bureaux, ses métiers, la vie d'un ordre. Un contenu pédagogique général (étiqueté comme
 * tel) ; les deux faits réglementaires sont cités avec leur source.
 */

export type OfficeId = "front" | "middle" | "back";

export interface Office {
  id: OfficeId;
  name: string;
  /** Son rôle, en une ligne. */
  role: string;
  /** Qui y travaille, en trois mots. */
  teams: [string, string, string];
}

export const OFFICES: Office[] = [
  {
    id: "front",
    name: "Front office",
    role: "Traite avec les clients et avec le marché.",
    teams: ["Vendeurs", "Traders", "Analystes"],
  },
  {
    id: "middle",
    name: "Middle office",
    role: "Contrôle chaque jour ce que fait le front.",
    teams: ["Risques", "Résultats", "Conformité"],
  },
  {
    id: "back",
    name: "Back office",
    role: "Dénoue les opérations et tient les comptes.",
    teams: ["Confirmation", "Règlement-livraison", "Comptabilité"],
  },
];

export const OFFICE_NAMES: Record<OfficeId, string> = {
  front: "Front office",
  middle: "Middle office",
  back: "Back office",
};

export interface Trade {
  name: string;
  office: OfficeId;
  /** Ce qu'il fait, en une ligne. */
  task: string;
  image: ArchiveSlug;
}

export const TRADES: Trade[] = [
  {
    name: "Vendeur",
    office: "front",
    task: "Reçoit les demandes des clients et leur propose des produits.",
    image: "parquet-toronto-1937",
  },
  {
    name: "Trader",
    office: "front",
    task: "Achète et vend sur le marché, dans les limites fixées.",
    image: "parquet-new-york-1963",
  },
  {
    name: "Analyste",
    office: "front",
    task: "Étudie les entreprises et les économies, publie ses analyses.",
    image: "salle-de-lecture",
  },
  {
    name: "Gestionnaire des risques",
    office: "middle",
    task: "Mesure les pertes possibles et fait respecter les limites.",
    image: "ordinateur-ibm-704",
  },
  {
    name: "Contrôleur des résultats",
    office: "middle",
    task: "Recalcule chaque soir les gains et les pertes du front.",
    image: "machine-a-calculer",
  },
  {
    name: "Opérations",
    office: "back",
    task: "Confirme chaque opération, puis règle titres et argent.",
    image: "registre",
  },
];

export interface OrderStep {
  title: string;
  office: OfficeId;
  detail: string;
  /** Un fait réglementaire, avec sa source officielle. */
  sources?: { label: string; href: string }[];
}

/** Les sources officielles du délai de règlement-livraison (consultées le 13/11/2026). */
export const SETTLEMENT_SOURCES = [
  {
    label: "SEC, un jour ouvré dès le 28/05/2024",
    href: "https://www.sec.gov/news/press-release/2023-29",
  },
  {
    label: "ESMA, règlement CSDR, article 5",
    href: "https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/csdr-0",
  },
];

export const ORDER_STEPS: OrderStep[] = [
  {
    title: "La demande",
    office: "front",
    detail: "Un client demande d'acheter ou de vendre ; le vendeur la prend.",
  },
  {
    title: "Le contrôle avant l'envoi",
    office: "middle",
    detail: "Le système refuse un ordre qui dépasserait une limite de risque.",
  },
  {
    title: "L'exécution",
    office: "front",
    detail: "Le trader passe l'ordre en bourse ou face à une contrepartie.",
  },
  {
    title: "La confirmation",
    office: "back",
    detail: "Les deux parties confirment le prix, la quantité et la date.",
  },
  {
    title: "Le règlement-livraison",
    office: "back",
    detail:
      "Les titres contre l'argent : un jour ouvré aux États-Unis, deux dans l'Union européenne.",
    sources: SETTLEMENT_SOURCES,
  },
  {
    title: "Le suivi",
    office: "middle",
    detail: "Chaque soir, la position est réévaluée et comparée à ses limites.",
  },
];
