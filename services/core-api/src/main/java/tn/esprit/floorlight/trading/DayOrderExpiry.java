package tn.esprit.floorlight.trading;

/**
 * Expiration des ordres « jour » dont la séance est finie. La plateforme la fait toutes les 30
 * secondes ; le rejeu des clients de démonstration (ADR-017) la demande à chaque clôture rejouée.
 */
public interface DayOrderExpiry {

    void expireEndedDayOrders();
}
