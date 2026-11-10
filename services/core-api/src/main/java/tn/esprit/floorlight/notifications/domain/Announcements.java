package tn.esprit.floorlight.notifications.domain;

import java.util.List;

/** L'historique des annonces envoyées. */
public interface Announcements {

    void insert(Announcement announcement);

    List<Announcement> recent(int limit);
}
