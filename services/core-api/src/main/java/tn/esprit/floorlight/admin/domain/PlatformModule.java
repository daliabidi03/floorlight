package tn.esprit.floorlight.admin.domain;

import java.util.Arrays;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * Les modules de la plateforme, tels que leur usage se lit dans le journal d'audit (ADM-11) :
 * chaque action inscrite appartient à un module. Le choix est exhaustif : une nouvelle action
 * sans module ne compile pas.
 */
public enum PlatformModule {
    ACCOUNTS,
    TRADING,
    PORTFOLIOS,
    RISK,
    MARKET_DATA,
    ARTIFICIAL_INTELLIGENCE,
    ADMINISTRATION,
    ARENA,
    ACADEMY,
    OTHER;

    /** Module d'une action du journal ; une action inconnue (retirée depuis) compte dans « autres ». */
    public static PlatformModule ofAction(String action) {
        return Arrays.stream(AuditAction.values())
                .filter(known -> known.name().equals(action))
                .findFirst()
                .map(PlatformModule::of)
                .orElse(OTHER);
    }

    static PlatformModule of(AuditAction action) {
        return switch (action) {
            case USER_REGISTERED,
                    EMAIL_VERIFIED,
                    LOGIN_SUCCEEDED,
                    LOGIN_FAILED,
                    ACCOUNT_LOCKED,
                    LOGOUT,
                    REFRESH_TOKEN_REUSED,
                    PASSWORD_RESET_REQUESTED,
                    PASSWORD_RESET_COMPLETED,
                    PASSWORD_CHANGED,
                    SESSION_CLOSED,
                    OTHER_SESSIONS_CLOSED,
                    TOTP_ENABLED,
                    TOTP_DISABLED,
                    EXTERNAL_IDENTITY_LINKED,
                    EXTERNAL_IDENTITY_UNLINKED,
                    EMAIL_CHANGE_REQUESTED,
                    EMAIL_CHANGED,
                    PROFILE_UPDATED,
                    ACCOUNT_EXPORTED,
                    ACCOUNT_DELETED,
                    ACCESS_DENIED,
                    NOTIFICATION_PREFERENCES_CHANGED -> ACCOUNTS;
            case ORDER_PLACED,
                    ORDER_EXECUTED,
                    ORDER_REJECTED,
                    ORDER_MODIFIED,
                    ORDER_CANCELLED,
                    ORDER_EXPIRED,
                    PROTECTION_SET,
                    PROTECTION_REMOVED,
                    LIVE_STRATEGY_STARTED,
                    LIVE_STRATEGY_STOPPED,
                    PROTECTION_TRIGGERED,
                    PRICE_ALERT_CREATED,
                    PRICE_ALERT_DELETED -> TRADING;
            case PORTFOLIO_OPENED, PORTFOLIO_RESET, PORTFOLIO_RETIRED -> PORTFOLIOS;
            case RISK_LIMITS_CHANGED,
                    ORDER_BLOCKED_BY_RISK,
                    STRESS_SCENARIO_CREATED,
                    STRESS_SCENARIO_UPDATED,
                    STRESS_SCENARIO_ARCHIVED,
                    STRESS_SCENARIO_RESTORED,
                    STRESS_THRESHOLD_CHANGED,
                    STRESS_TEST_PUBLISHED,
                    STRESS_TEST_UNPUBLISHED,
                    MODEL_PORTFOLIO_CREATED,
                    MODEL_PORTFOLIO_PUBLISHED,
                    MODEL_PORTFOLIO_UNPUBLISHED,
                    DIVERSIFICATION_POLICY_PROPOSED,
                    DIVERSIFICATION_POLICY_REVIEWED,
                    DIVERSIFICATION_POLICY_ADOPTED -> RISK;
            case SIMULATION_SETTINGS_CHANGED,
                    SIMULATION_PARAMETERS_CHANGED,
                    EXECUTION_PARAMETERS_CHANGED,
                    ISLAMIC_SCREENING_CHANGED,
                    NEWS_FEED_CREATED,
                    NEWS_FEED_UPDATED,
                    NEWS_FEED_STATUS_CHANGED,
                    INSTRUMENT_CREATED,
                    INSTRUMENT_UPDATED,
                    INSTRUMENT_STATUS_CHANGED,
                    DATA_SOURCE_UPDATED,
                    DATA_REFRESH_REQUESTED -> MARKET_DATA;
            case AI_MODEL_TRAINED, AI_MODEL_ACTIVATED, AI_ANALYSIS_STARTED, AI_DATASET_EXCLUDED, AI_DATASET_USED ->
                ARTIFICIAL_INTELLIGENCE;
            case USER_INVITED,
                    INVITATION_ACCEPTED,
                    ROLES_CHANGED,
                    USER_STATUS_CHANGED,
                    USER_UNLOCKED,
                    TOTP_RESET_BY_ADMIN,
                    USER_RENAMED,
                    PASSWORD_RESET_SENT_BY_ADMIN,
                    SESSIONS_REVOKED_BY_ADMIN,
                    ROLE_PREVIEW_OPENED,
                    USER_DELETED_BY_ADMIN,
                    AUDIT_VERIFIED,
                    DEMO_CLIENTS_GENERATED,
                    DEMO_CLIENTS_REMOVED,
                    TECHNICAL_DATA_PURGED,
                    USERS_EXPORTED,
                    AUDIT_LOG_EXPORTED,
                    ANNOUNCEMENT_SENT -> ADMINISTRATION;
            case COMPETITION_CREATED,
                    COMPETITION_UPDATED,
                    COMPETITION_ARCHIVED,
                    COMPETITION_JOINED,
                    COMPETITION_PUBLISHED,
                    COMPETITION_ANNOUNCED -> ARENA;
            case MARKET_SCENARIO_CREATED,
                    MARKET_SCENARIO_UPDATED,
                    MARKET_SCENARIO_ARCHIVED,
                    MARKET_SCENARIO_RESTORED,
                    GAME_LEVEL_UPDATED,
                    GAME_LEVEL_ENABLED,
                    GAME_LEVEL_DISABLED,
                    GAME_LEVEL_ACCESS_CHANGED,
                    GAME_PROGRESS_RESET,
                    GAME_LEVEL_PASSED,
                    COURSE_UPDATED,
                    HOMEWORK_CREATED,
                    HOMEWORK_ARCHIVED,
                    LESSON_CREATED,
                    LESSON_UPDATED,
                    LESSON_PUBLISHED,
                    LESSON_ARCHIVED,
                    LESSON_MOVED,
                    QUIZ_QUESTION_ADDED,
                    QUIZ_QUESTION_REPLACED,
                    QUIZ_QUESTION_ARCHIVED,
                    EXERCISE_CREATED,
                    EXERCISE_UPDATED,
                    EXERCISE_ARCHIVED,
                    EXERCISE_RESTORED -> ACADEMY;
        };
    }
}
