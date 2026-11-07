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

export interface Activity {
  name: string;
  description: string;
}

export const ACTIVITIES: Activity[] = [
  {
    name: "Passer des ordres",
    description:
      "Au marché, à cours limité ou stop, sur les actions, les obligations, les matières premières et les devises, avec écart, frais et glissement.",
  },
  {
    name: "Suivre un portefeuille",
    description:
      "Valeur, gains réalisés et latents, positions et historique, recalculés avec les prix du fil.",
  },
  {
    name: "Mesurer le risque",
    description:
      "Valeur à risque, exposition, limites, et un feu qui dit avant chaque ordre ce qu'il change.",
  },
  {
    name: "Tester une stratégie",
    description:
      "Choisissez-en une ou construisez la vôtre, puis rejouez-la sur l'historique. Un détecteur prévient quand elle est trop réglée sur le passé.",
  },
  {
    name: "Comprendre avec l'IA",
    description:
      "Prédictions, sentiment des actualités et agent de trading, chacun avec son incertitude et son explication.",
  },
  {
    name: "Éprouver une banque",
    description:
      "Des stress tests sur des banques conventionnelles et islamiques, à partir des chiffres de la Banque centrale de Tunisie.",
  },
  {
    name: "Tarifer une assurance",
    description: "Tarification, marges, sinistralité et provisionnement, sur des données étudiées.",
  },
  {
    name: "Apprendre et se mesurer",
    description: "Parcours de l'Académie, scénarios de marché, défis, concours et classements.",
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
    answer:
      "C'est un Projet Intégré de l'option Fintech d'ESPRIT, année 2026-2027, mené par un développeur.",
  },
];
