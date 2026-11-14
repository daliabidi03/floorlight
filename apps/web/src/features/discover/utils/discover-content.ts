import type { ArchiveSlug } from "@/shared/lib/archive-images";
import { BUILT_BY } from "@/shared/lib/authorship";

/**
 * Les textes de la page « Découvrir » (EXT-21). Aucun chiffre ici : ceux de la page viennent de
 * l'API. Chaque phrase décrit ce que la plateforme fait vraiment aujourd'hui, sans partenaire, sans
 * témoignage et sans promesse.
 */

export interface Audience {
  id: string;
  name: string;
  situation: string;
  whatYouDo: string;
  link: { to: string; label: string };
}

export const AUDIENCES: Audience[] = [
  {
    id: "debutant",
    name: "Débutant",
    situation: "Vous n'avez jamais acheté une action.",
    whatYouDo:
      "L'Académie part de zéro, avec des leçons courtes et des quiz. Chaque terme technique s'explique là où il apparaît, et votre premier ordre affiche son coût avant l'envoi.",
    link: { to: "/learn", label: "Voir l'Académie" },
  },
  {
    id: "etudiant",
    name: "Étudiant",
    situation: "Vous voulez relier le cours à la pratique.",
    whatYouDo:
      "Vous construisez un portefeuille, testez une stratégie sur l'historique, rejouez les crises de 2008, 2020 et 2022, puis vous vous mesurez aux autres dans l'Arène.",
    link: { to: "/markets", label: "Parcourir les marchés" },
  },
  {
    id: "analyste",
    name: "Analyste",
    situation: "Vous voulez mesurer, pas deviner.",
    whatYouDo:
      "Backtests avec le même modèle d'exécution que les ordres, valeur à risque, prédictions comparées à une référence simple, stress tests de banques et tarification d'assurance.",
    link: { to: "/sources", label: "Lire les sources et les méthodes" },
  },
  {
    id: "enseignant",
    name: "Enseignant",
    situation: "Vous préparez un cours ou un concours.",
    whatYouDo:
      "Vous publiez des leçons et des quiz, suivez la progression de chaque élève et ouvrez un concours avec son capital et ses règles. Ces comptes sont créés sur invitation.",
    link: { to: "/about", label: "Découvrir le projet" },
  },
];

export type ActivityTheme = "MARKETS" | "RISK" | "LAB" | "LEARN";

export const ACTIVITY_THEMES: { value: ActivityTheme; label: string }[] = [
  { value: "MARKETS", label: "Marchés" },
  { value: "RISK", label: "Risque" },
  { value: "LAB", label: "Laboratoire" },
  { value: "LEARN", label: "Apprendre" },
];

export interface Activity {
  name: string;
  /** Une ligne (EXT-61). */
  description: string;
  theme: ActivityTheme;
  /** L'écran où on le fait (un compte gratuit est demandé à l'entrée). */
  to: string;
  image: ArchiveSlug;
  /** Une information discrète : d'où viennent les chiffres, ou ce qui l'accompagne. */
  note: string;
}

export const ACTIVITIES: Activity[] = [
  {
    name: "Passer des ordres",
    description: "Au marché, à cours limité ou stop, avec écart, frais et glissement.",
    theme: "MARKETS",
    to: "/trade",
    image: "parquet-new-york-1963",
    note: "Cours différés ou simulés, toujours signalés",
  },
  {
    name: "Suivre un portefeuille",
    description: "Valeur, gains réalisés et latents, recalculés à chaque cours.",
    theme: "MARKETS",
    to: "/portfolios",
    image: "registre",
    note: "Argent virtuel uniquement",
  },
  {
    name: "Mesurer le risque",
    description: "Valeur à risque, exposition et limites ; un feu avant chaque ordre.",
    theme: "RISK",
    to: "/portfolios",
    image: "chambre-forte-1967",
    note: "Niveau de confiance et horizon toujours dits",
  },
  {
    name: "Tester une stratégie",
    description: "Rejouez une idée sur l'historique ; un détecteur signale le surapprentissage.",
    theme: "LAB",
    to: "/strategies",
    image: "telescripteur",
    note: "Même modèle d'exécution que le trading",
  },
  {
    name: "Comprendre avec l'IA",
    description: "Prédictions, sentiment des actualités et agent de trading, expliqués.",
    theme: "LAB",
    to: "/ai-agent",
    image: "ordinateur-ibm-704",
    note: "Toujours avec son incertitude",
  },
  {
    name: "Éprouver une banque",
    description: "Stress tests de banques conventionnelles et islamiques.",
    theme: "RISK",
    to: "/stress-testing",
    image: "wall-street-1929",
    note: "Chiffres de la Banque centrale de Tunisie",
  },
  {
    name: "Tarifer une assurance",
    description: "Tarification, marges, sinistralité et provisionnement.",
    theme: "RISK",
    to: "/actuarial",
    image: "machine-a-calculer",
    note: "Sur des données étudiées, signalées",
  },
  {
    name: "Apprendre et se mesurer",
    description: "Leçons de l'Académie, scénarios de marché, défis et concours.",
    theme: "LEARN",
    to: "/academy",
    image: "salle-de-lecture",
    note: "Progression suivie leçon par leçon",
  },
];

export interface Step {
  title: string;
  description: string;
}

export const STEPS: Step[] = [
  {
    title: "Créez votre compte",
    description:
      "Un pseudonyme, une adresse e-mail, un mot de passe. C'est gratuit, sans carte bancaire.",
  },
  {
    title: "Ouvrez un portefeuille virtuel",
    description:
      "Donnez-lui un nom, un capital et une devise. Aucun argent réel n'entre ni ne sort.",
  },
  {
    title: "Passez votre premier ordre",
    description:
      "Choisissez un instrument, lisez le coût et le risque avant d'envoyer, puis suivez le résultat en direct.",
  },
];

export const SECURITY_FACTS: string[] = [
  "Aucune carte bancaire, aucun argent réel : il n'y a rien à prélever et rien à retirer.",
  "Votre mot de passe est haché avec Argon2id : personne ne peut le relire.",
  "Votre adresse e-mail et votre secret de double authentification sont chiffrés en base.",
  "La double authentification par code se règle dans votre profil.",
  "Le serveur vérifie vos droits à chaque action, pas seulement l'écran.",
  "Connexions, ordres et changements de rôle entrent dans un journal d'audit chaîné : une ligne modifiée se voit.",
  "Vous pouvez exporter vos données ou supprimer votre compte depuis votre profil.",
];

export interface Question {
  id: string;
  question: string;
  answer: string;
  link?: { to: string; label: string };
}

export const QUESTIONS: Question[] = [
  {
    id: "perdre-argent",
    question: "Puis-je perdre de l'argent ?",
    answer:
      "Non. Tout se joue en argent virtuel : vos gains et vos pertes n'existent que dans le simulateur.",
  },
  {
    id: "retirer-gains",
    question: "Puis-je retirer mes gains ?",
    answer: "Non, pour la même raison. Floorlight n'est relié à aucun courtier ni à aucune banque.",
  },
  {
    id: "prix-reels",
    question: "Les prix sont-ils réels ?",
    answer:
      "Cela dépend de l'instrument. Beaucoup viennent de Yahoo Finance, avec le retard de la place. Les obligations sont calculées sur des courbes officielles. La Bourse de Tunis est simulée, faute de source autorisée. L'écran dit toujours de quoi il s'agit.",
  },
  {
    id: "prix-masques",
    question: "Pourquoi certains prix sont-ils masqués sans compte ?",
    answer:
      "Yahoo Finance et la Banque centrale de Tunisie ne permettent pas d'afficher leurs cours à un visiteur. Sans compte, l'instrument est nommé et sa fiche se lit, sans aucun prix.",
  },
  {
    id: "niveau",
    question: "Faut-il déjà s'y connaître ?",
    answer:
      "Non. L'Académie commence par les bases, et les termes techniques sont expliqués à l'écran, avec un exemple chiffré.",
  },
  {
    id: "conseil",
    question: "Floorlight me dit-il quoi acheter ?",
    answer:
      "Non. C'est une simulation éducative, pas un conseil en investissement. Une prédiction du modèle affiche son incertitude, sa date et sa version, pour être discutée, pas suivie.",
  },
  {
    id: "gratuit",
    question: "Combien ça coûte ?",
    answer: "Rien. L'inscription est gratuite et aucune carte bancaire n'est demandée.",
  },
  {
    id: "origine",
    question: "Qui a construit Floorlight ?",
    answer: BUILT_BY,
    link: { to: "/about", label: "À propos" },
  },
];
