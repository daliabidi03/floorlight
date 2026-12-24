import { createContext, type ReactNode } from "react";

/**
 * La rubrique de la page ouverte (« Risk & Quant Lab »), fournie par le cadre de l'application
 * connectée (EXT-242, B.3) : l'en-tête commun la montre en sur-titre, sur toutes les pages, même là
 * où la barre du haut la cache faute de place. `undefined` : hors de l'application (pages
 * publiques, exemples, tests d'un écran seul), l'en-tête garde sa mise en page d'avant.
 */
export const PageSectionContext = createContext<string | null | undefined>(undefined);

/** « Comment faire » : les gestes de la page ouverte pour ce lecteur (EXT-250) ; null sans gestes. */
export const PageStepsContext = createContext<{
  pathname: string;
  steps: readonly string[];
} | null>(null);

/** L'icône de la page dans la barre latérale : l'en-tête la montre quand l'écran n'en donne pas. */
export const PageIconContext = createContext<ReactNode>(null);
