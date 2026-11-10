package tn.esprit.floorlight.support;

import java.util.ArrayList;
import java.util.List;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationMailer;

/** Remplace l'envoi SMTP des notifications dans les tests : chaque e-mail est gardé en mémoire. */
public class RecordingNotificationMailer implements NotificationMailer {

    public record SentNotification(String recipient, String displayName, Notification notification) {}

    private final List<SentNotification> sent = new ArrayList<>();

    @Override
    public synchronized void send(String email, String displayName, Notification notification) {
        sent.add(new SentNotification(email, displayName, notification));
    }

    public synchronized List<SentNotification> sentTo(String email) {
        return sent.stream().filter(mail -> mail.recipient().equals(email)).toList();
    }
}
