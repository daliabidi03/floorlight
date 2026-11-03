/**
 * Pourquoi un écran demande de se connecter (ADR-029 D1) : une phrase par espace réservé, dite sur
 * l'écran de connexion quand on y arrive depuis lui. Le plus long préfixe qui correspond l'emporte.
 */
const REASONS: [prefix: string, reason: string][] = [
  [
    "/trade",
    "Passer un ordre demande un compte : votre portefeuille virtuel et vos ordres vous appartiennent.",
  ],
  ["/portfolios", "Vos portefeuilles virtuels sont à vous : connectez-vous pour les retrouver."],
  ["/transactions", "Votre historique d'ordres et de mouvements est personnel."],
  ["/dashboard", "Votre tableau de bord réunit vos portefeuilles, vos alertes et vos analyses."],
  ["/strategies", "Un backtest se lance et se garde avec votre compte."],
  ["/my-analyses", "Vos analyses enregistrées sont gardées avec votre compte."],
  [
    "/academy",
    "Les leçons gardent votre progression, vos quiz et vos exercices : elles demandent un compte.",
  ],
  ["/arena", "Les concours et les défis classent chaque participant : ils demandent un compte."],
  ["/risk-lab", "Le Risk Lab garde vos stress tests et vos études : il demande un compte."],
  ["/markets/", "Le cours de cet instrument vient d'un fournisseur réservé aux inscrits."],
  ["/profile", "Votre profil et vos préférences sont personnels."],
  ["/admin", "Cet espace est réservé aux administrateurs."],
];

export function signInReasonOf(path: string): string | null {
  const match = REASONS.filter(([prefix]) => path.startsWith(prefix)).sort(
    (first, second) => second[0].length - first[0].length,
  )[0];
  return match?.[1] ?? null;
}
