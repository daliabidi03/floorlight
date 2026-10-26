package tn.esprit.salledemarche.admin.domain;

/** Sait dire si la base de données répond. Implémentée dans {@code admin.infrastructure}. */
public interface DatabaseProbe {

    boolean isReachable();
}
