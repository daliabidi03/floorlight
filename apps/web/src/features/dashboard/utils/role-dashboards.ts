import {
  BookOpen,
  Eye,
  FileText,
  FlaskConical,
  type LucideIcon,
  Shield,
  Trophy,
  Users,
} from "lucide-react";

import type { DashboardRole } from "./dashboard-role";

/**
 * Ce que montre le tableau de bord de chaque rôle (EXT-125 à EXT-127), en un seul endroit : la
 * page elle-même et l'aperçu par rôle de l'administration le lisent tous deux.
 */

/** L'objectif de chaque tableau de bord (12 mots au plus, EXT-62). */
export const ROLE_PURPOSES: Record<DashboardRole, string> = {
  // Le Command Center s'ouvre sur les marchés ; le portefeuille d'exemple est dans la vue détaillée
  ADMIN: "Les marchés et la santé de la plateforme.",
  INSTRUCTOR: "Suivre la classe, ses concours et ses derniers contenus.",
  ANALYST: "Lire le dernier stress test et le dernier calcul actuariel.",
  TRADER: "Suivre son portefeuille, sa progression et ses concours.",
};

export interface QuickActionSpec {
  label: string;
  to: string;
  icon: LucideIcon;
}

/** Les actions rapides ; celles de l'apprenant suivent sa prochaine leçon et son concours. */
export function quickActionsOf(
  role: DashboardRole,
  nextLessonTo = "/academy",
  arenaTo = "/arena",
  isCompeting = false,
): QuickActionSpec[] {
  switch (role) {
    case "TRADER":
      return [
        { label: "Continuer la leçon", to: nextLessonTo, icon: BookOpen },
        // Déjà inscrit, il mène à son concours : « Rejoindre » mentait (EXT-241, V-43)
        {
          label: isCompeting ? "Voir mon concours" : "Rejoindre le concours",
          to: arenaTo,
          icon: Trophy,
        },
      ];
    case "INSTRUCTOR":
      return [
        { label: "Créer un concours", to: "/arena?nouveau=concours", icon: Trophy },
        { label: "Écrire une leçon", to: "/admin/learning-content/new-lesson", icon: FileText },
        { label: "Voir les apprenants", to: "/academy/learners", icon: Users },
      ];
    case "ANALYST":
      return [
        { label: "Lancer un stress test", to: "/stress-testing", icon: FlaskConical },
        { label: "Ouvrir l'actuariat", to: "/actuarial", icon: Shield },
      ];
    case "ADMIN":
      return [
        { label: "Utilisateurs et rôles", to: "/admin/users", icon: Users },
        { label: "Aperçu par rôle", to: "/admin/role-preview", icon: Eye },
      ];
  }
}

/**
 * Au Command Center, l'espace propre à chaque rôle, replié sous le Pouls et le Radar : il se lit à
 * l'ouverture, pour que le premier affichage garde 8 requêtes au plus (EXT-243, B.7 et B.8).
 */
export const ROLE_SPACES: Record<Exclude<DashboardRole, "TRADER">, string> = {
  ADMIN: "Supervision et usage",
  INSTRUCTOR: "Votre classe",
  ANALYST: "Vos stress tests",
};

/** Les questions auxquelles répond chaque tableau de bord, dans l'ordre de la page. */
/** Une zone du Command Center, et le droit qui l'ouvre (EXT-243, B.1) ; sans droit : toujours là. */
export interface CommandCenterZoneSpec {
  title: string;
  content: string;
  permission: string | null;
}

/**
 * Les cinq zones du Command Center, le tableau de bord de tous les rôles (EXT-243, A.2 n° 1) :
 * core-api ne lit une zone que si le compte a le droit qu'elle demande.
 */
export const COMMAND_CENTER_ZONES: CommandCenterZoneSpec[] = [
  {
    title: "Pouls des marchés",
    content: "régime du marché, grands indices, Horloge des places",
    permission: "market:read",
  },
  {
    title: "Votre position",
    content: "portefeuille actif, gain ou perte, risque",
    permission: "portfolio:manage",
  },
  {
    title: "Radar",
    content: "mouvements, anomalies, ordres proches, actualités, agenda",
    permission: "market:read",
  },
  {
    title: "Votre prochaine étape",
    content: "leçon, concours et actions ouvertes par ses droits",
    permission: null,
  },
  {
    title: "Espace d'intelligence",
    content: "dernières analyses IA, backtest, stress test, modèles",
    permission: null,
  },
];

/** Les blocs de la vue détaillée (« Vue détaillée » du tableau de bord), rôle par rôle. */
export const ROLE_BLOCKS: Record<DashboardRole, string[]> = {
  TRADER: [
    "Où en suis-je ? Académie, Salle des jeux, Arène",
    "Gain ou perte, et valeur du portefeuille",
    "Indicateurs du portefeuille et derniers ordres",
    "Positions, marchés et widgets personnalisables",
  ],
  INSTRUCTOR: [
    "Apprenants actifs, progression moyenne, en difficulté, sessions à venir",
    "Progression par parcours",
    "Qui a besoin d'aide ?",
    "Quels concours sont ouverts ?",
    "Qu'ai-je publié dernièrement ?",
  ],
  ANALYST: [
    "Stress tests lancés, sous le seuil, scénarios publiés, dernier résultat",
    "Banques × scénarios",
    "Dernières simulations, face au superviseur",
  ],
  ADMIN: [
    "En un coup d'œil : services, sources, clients, ordres, erreurs",
    "Qui utilise la plateforme ? Que vient-il de se passer ? Dali répond-il ?",
    "Aperçu des tableaux de bord des autres rôles",
  ],
};
