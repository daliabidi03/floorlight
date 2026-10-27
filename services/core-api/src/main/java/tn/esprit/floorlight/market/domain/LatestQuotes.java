package tn.esprit.floorlight.market.domain;

import java.util.List;

/** Dernières cotations conservées par market-engine, relues au démarrage (Redis ne rejoue rien). */
public interface LatestQuotes {

    List<Quote> readAll();
}
