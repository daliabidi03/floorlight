package tn.esprit.floorlight.admin.domain;

/** Ce que la supervision lit de la base (port ; réalisé en SQL). */
public interface DatabaseInspector {

    DatabaseHealth inspect(int slowQueryCount);
}
