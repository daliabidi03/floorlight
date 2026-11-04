package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.AuditAction;

/** Chaque action du journal appartient à un module de la plateforme (ADM-11). */
class PlatformModuleTest {

    @Test
    void everyAuditedActionBelongsToAModule() {
        assertThat(Arrays.stream(AuditAction.values()).map(PlatformModule::of)).doesNotContain(PlatformModule.OTHER);
    }

    @Test
    void ordersAreTradingAndLoginsAreAccounts() {
        assertThat(PlatformModule.ofAction("ORDER_PLACED")).isEqualTo(PlatformModule.TRADING);
        assertThat(PlatformModule.ofAction("PROTECTION_TRIGGERED")).isEqualTo(PlatformModule.TRADING);
        assertThat(PlatformModule.ofAction("LOGIN_SUCCEEDED")).isEqualTo(PlatformModule.ACCOUNTS);
        assertThat(PlatformModule.ofAction("RISK_LIMITS_CHANGED")).isEqualTo(PlatformModule.RISK);
        assertThat(PlatformModule.ofAction("SIMULATION_SETTINGS_CHANGED")).isEqualTo(PlatformModule.MARKET_DATA);
    }

    @Test
    void competitionsAndEntriesAreTheArena() {
        assertThat(PlatformModule.ofAction("COMPETITION_CREATED")).isEqualTo(PlatformModule.ARENA);
        assertThat(PlatformModule.ofAction("COMPETITION_JOINED")).isEqualTo(PlatformModule.ARENA);
        // Contenus pédagogiques gérés par le formateur (ADM-03, ADR-027 D6)
        assertThat(PlatformModule.ofAction("LESSON_PUBLISHED")).isEqualTo(PlatformModule.ACADEMY);
        assertThat(PlatformModule.ofAction("MARKET_SCENARIO_CREATED")).isEqualTo(PlatformModule.ACADEMY);
        assertThat(PlatformModule.ofAction("QUIZ_QUESTION_REPLACED")).isEqualTo(PlatformModule.ACADEMY);
    }

    @Test
    void anActionNoLongerKnownCountsAsOther() {
        assertThat(PlatformModule.ofAction("ACTION_RETIREE")).isEqualTo(PlatformModule.OTHER);
    }
}
