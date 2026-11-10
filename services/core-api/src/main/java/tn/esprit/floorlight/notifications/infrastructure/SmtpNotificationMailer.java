package tn.esprit.floorlight.notifications.infrastructure;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationMailer;

/**
 * Une notification par e-mail, en français, quand son destinataire l'a choisi (EXT-54) : envoyée sur
 * son propre fil, jamais dans la réponse. Les adresses ne sont jamais journalisées (SEC-05).
 */
@Component
class SmtpNotificationMailer implements NotificationMailer {

    private static final Logger LOGGER = LoggerFactory.getLogger(SmtpNotificationMailer.class);

    private static final String SIGNATURE =
            "\n\nVos préférences de notification se règlent dans votre profil :\n%s/profile"
                    + "\n\n— Floorlight, simulateur de salle de marché pédagogique."
                    + "\nSimulation éducative : aucun conseil en investissement.";

    private final JavaMailSender mailSender;
    private final TaskExecutor executor;
    private final String publicUrl;
    private final String from;

    SmtpNotificationMailer(
            JavaMailSender mailSender,
            @Qualifier("notificationMailExecutor") TaskExecutor executor,
            @Value("${floorlight.mail.public-url}") String publicUrl,
            @Value("${floorlight.mail.from}") String from) {
        this.mailSender = mailSender;
        this.executor = executor;
        this.publicUrl = publicUrl;
        this.from = from;
    }

    @Override
    public void send(String email, String displayName, Notification notification) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Floorlight — " + notification.title());
        String link = notification.link() == null ? "" : "\n\n" + publicUrl + notification.link();
        message.setText(
                "Bonjour " + displayName + ",\n\n" + notification.body() + link + SIGNATURE.formatted(publicUrl));
        executor.execute(() -> deliver(message, notification));
    }

    private void deliver(SimpleMailMessage message, Notification notification) {
        try {
            mailSender.send(message);
        } catch (MailException exception) {
            // Le message d'une erreur SMTP peut contenir l'adresse : on ne journalise que sa nature
            LOGGER.atError()
                    .addKeyValue("notificationId", notification.id())
                    .addKeyValue("errorType", exception.getClass().getSimpleName())
                    .log("Envoi d'une notification par e-mail impossible : elle reste dans la cloche");
        }
    }
}
