package tn.esprit.floorlight.shared;

/**
 * Catalogue des opérations importantes inscrites au journal d'audit (SEC-07). Chaque phase y ajoute
 * les siennes ; le libellé français est affiché dans l'écran « Journal d'audit ».
 */
public enum AuditAction {
    USER_REGISTERED("Inscription"),
    EMAIL_VERIFIED("E-mail vérifié"),
    LOGIN_SUCCEEDED("Connexion réussie"),
    LOGIN_FAILED("Connexion refusée"),
    ACCOUNT_LOCKED("Compte verrouillé après des échecs"),
    LOGOUT("Déconnexion"),
    REFRESH_TOKEN_REUSED("Réutilisation d'un jeton de session (session révoquée)"),
    PASSWORD_RESET_REQUESTED("Mot de passe oublié"),
    PASSWORD_RESET_COMPLETED("Mot de passe réinitialisé"),
    PASSWORD_CHANGED("Mot de passe modifié"),
    TOTP_ENABLED("Double authentification activée"),
    TOTP_DISABLED("Double authentification désactivée"),
    PROFILE_UPDATED("Profil modifié"),
    ACCOUNT_EXPORTED("Données du compte exportées"),
    ACCOUNT_DELETED("Compte supprimé"),
    USER_INVITED("Collaborateur invité"),
    INVITATION_ACCEPTED("Invitation acceptée"),
    ROLES_CHANGED("Rôles modifiés"),
    USER_STATUS_CHANGED("Statut du compte modifié"),
    USER_UNLOCKED("Compte déverrouillé"),
    TOTP_RESET_BY_ADMIN("Double authentification réinitialisée par un administrateur"),
    ACCESS_DENIED("Accès refusé"),
    AUDIT_VERIFIED("Intégrité du journal vérifiée"),
    SIMULATION_SETTINGS_CHANGED("Paramètres de simulation modifiés"),
    SIMULATION_PARAMETERS_CHANGED("Paramètres des modèles modifiés"),
    EXECUTION_PARAMETERS_CHANGED("Paramètres d'exécution modifiés"),
    NEWS_FEED_CREATED("Flux d'actualités ajouté"),
    NEWS_FEED_UPDATED("Flux d'actualités modifié"),
    NEWS_FEED_STATUS_CHANGED("Flux d'actualités archivé ou réactivé"),
    INSTRUMENT_CREATED("Instrument ajouté"),
    INSTRUMENT_UPDATED("Instrument modifié"),
    INSTRUMENT_STATUS_CHANGED("Instrument archivé ou réactivé"),
    DATA_SOURCE_UPDATED("Source de données modifiée"),
    DATA_REFRESH_REQUESTED("Mise à jour de données relancée"),
    MARKET_SCENARIO_CREATED("Scénario de marché créé"),
    MARKET_SCENARIO_UPDATED("Scénario de marché modifié"),
    MARKET_SCENARIO_ARCHIVED("Scénario de marché archivé"),
    MARKET_SCENARIO_RESTORED("Scénario de marché réactivé"),
    AI_MODEL_TRAINED("Modèle d'IA entraîné"),
    AI_MODEL_ACTIVATED("Version de modèle d'IA activée"),
    AI_DATASET_EXCLUDED("Jeu de données d'IA écarté des entraînements"),
    AI_DATASET_USED("Jeu de données d'IA repris dans les entraînements"),
    PORTFOLIO_OPENED("Portefeuille ouvert"),
    PORTFOLIO_RESET("Portefeuille réinitialisé"),
    ORDER_PLACED("Ordre passé"),
    ORDER_EXECUTED("Ordre exécuté"),
    ORDER_REJECTED("Ordre refusé"),
    ORDER_MODIFIED("Ordre modifié"),
    ORDER_CANCELLED("Ordre annulé"),
    ORDER_EXPIRED("Ordre expiré"),
    PROTECTION_SET("Protection d'une position réglée"),
    PROTECTION_REMOVED("Protection d'une position retirée"),
    PROTECTION_TRIGGERED("Protection déclenchée"),
    RISK_LIMITS_CHANGED("Limites de risque d'un portefeuille modifiées"),
    ORDER_BLOCKED_BY_RISK("Ordre bloqué par une limite de risque"),
    DEMO_CLIENTS_GENERATED("Clients de démonstration générés"),
    DEMO_CLIENTS_REMOVED("Clients de démonstration retirés"),
    TECHNICAL_DATA_PURGED("Données techniques expirées effacées"),
    USERS_EXPORTED("Liste des comptes exportée"),
    AUDIT_LOG_EXPORTED("Journal d'audit exporté"),
    COMPETITION_CREATED("Concours créé"),
    COMPETITION_UPDATED("Concours modifié"),
    COMPETITION_ARCHIVED("Concours archivé"),
    COMPETITION_JOINED("Inscription à un concours"),
    COURSE_UPDATED("Parcours modifié"),
    LESSON_CREATED("Leçon créée"),
    LESSON_UPDATED("Leçon modifiée"),
    LESSON_PUBLISHED("Leçon publiée"),
    LESSON_ARCHIVED("Leçon archivée"),
    LESSON_MOVED("Leçon déplacée dans son parcours"),
    QUIZ_QUESTION_ADDED("Question de quiz ajoutée"),
    QUIZ_QUESTION_REPLACED("Question de quiz remplacée"),
    QUIZ_QUESTION_ARCHIVED("Question de quiz retirée"),
    EXERCISE_CREATED("Exercice créé"),
    EXERCISE_UPDATED("Exercice modifié"),
    EXERCISE_ARCHIVED("Exercice archivé"),
    EXERCISE_RESTORED("Exercice rétabli");

    private final String label;

    AuditAction(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
