/**
 * Trois tailles de logo seulement (audit de design : 18, 24 et 44 px) : dans une ligne de texte (bandeau,
 * ticket), dans une rangée de liste ou une carte, en tête d'une fiche ou d'un grand graphique.
 */
export const LOGO_SIZES = { inline: 18, row: 24, header: 44 } as const;

export type LogoSize = keyof typeof LOGO_SIZES;
