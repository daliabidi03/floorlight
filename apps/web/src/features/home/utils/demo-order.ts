/**
 * L'ordre de démonstration de la page d'accueil (ADR-015) : une action fictive à 100 USD, le
 * départ en base 100 de la trajectoire du chapitre « Le prix ». Ce sont les paramètres que le
 * visiteur envoie ; tous les chiffres affichés viennent ensuite de l'API.
 */
export const DEMO_PRICE = 100;
export const DEMO_CURRENCY = "USD";

/** Journées de bourse simulées dans le chapitre « Le prix ». */
export const DEMO_STEPS = 120;

/** Volatilité annuelle de départ du chapitre « Le risque » (curseur), en ratio. */
export const DEFAULT_ANNUAL_VOLATILITY = 0.2;
