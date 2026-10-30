package tn.esprit.floorlight.admin.domain;

/** L'état publié par le fil des prix et la collecte des actualités (port ; réalisé par Redis). */
public interface FeedHeartbeatsSource {

    FeedHeartbeats read();
}
