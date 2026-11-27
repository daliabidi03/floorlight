import { createContext } from "react";

/**
 * La rubrique de la page ouverte (« Risk & Quant Lab »), fournie par le cadre de l'application
 * connectée (EXT-242, B.3) : l'en-tête commun la montre en sur-titre, sur toutes les pages, même là
 * où la barre du haut la cache faute de place. `undefined` : hors de l'application (pages
 * publiques, exemples, tests d'un écran seul), l'en-tête garde sa mise en page d'avant.
 */
export const PageSectionContext = createContext<string | null | undefined>(undefined);
