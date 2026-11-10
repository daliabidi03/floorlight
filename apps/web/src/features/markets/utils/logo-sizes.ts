/**
 * Trois tailles de logo seulement (critique de design du lot C) : dans une ligne de texte (bandeau,
 * ticket), dans une rangée de liste ou une carte, en tête d'une fiche ou d'un grand graphique.
 */
export const LOGO_SIZES = { inline: 20, row: 32, header: 48 } as const;

export type LogoSize = keyof typeof LOGO_SIZES;
