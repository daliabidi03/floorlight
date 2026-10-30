package tn.esprit.floorlight.identity.infrastructure;

import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tn.esprit.floorlight.identity.domain.IdentityMailer;

/**
 * E-mails de l'identité, en français, envoyés par SMTP (Mailpit en développement).
 *
 * <p>Ils partent <strong>après</strong> la validation de la transaction, et en arrière-plan : la
 * réponse ne met pas plus de temps quand l'adresse a un compte, ce qui empêcherait de deviner les
 * comptes existants en mesurant les temps de réponse. Les liens portent le jeton dans le fragment
 * de l'URL ({@code #token=…}), qui n'est jamais envoyé au serveur ni écrit dans ses journaux.
 * Les adresses e-mail ne sont jamais journalisées (SEC-05).
 */
@Component
class SmtpIdentityMailer implements IdentityMailer {

    private static final Logger LOGGER = LoggerFactory.getLogger(SmtpIdentityMailer.class);
    private static final String SIGNATURE = "\n\n— Floorlight, simulateur de salle de marché pédagogique."
            + "\nSimulation éducative : aucun conseil en investissement.";

    private final JavaMailSender mailSender;
    private final TaskExecutor taskExecutor;
    private final MailProperties properties;

    SmtpIdentityMailer(
            JavaMailSender mailSender,
            @Qualifier("identityMailExecutor") TaskExecutor taskExecutor,
            MailProperties properties) {
        this.mailSender = mailSender;
        this.taskExecutor = taskExecutor;
        this.properties = properties;
    }

    @Override
    public void sendEmailVerification(String email, String displayName, String token) {
        send(
                email,
                "Floorlight — confirmez votre adresse e-mail",
                "Bonjour " + displayName + ",\n\n"
                        + "Bienvenue sur Floorlight. Pour activer votre compte, confirmez votre adresse en ouvrant ce lien"
                        + " (valable 24 heures) :\n\n"
                        + link("/verify-email", token)
                        + "\n\nSi vous n'êtes pas à l'origine de cette inscription, ignorez ce message :"
                        + " aucun compte ne sera activé.");
    }

    @Override
    public void sendRegistrationAttemptNotice(String email, String displayName) {
        send(
                email,
                "Floorlight — tentative d'inscription avec votre adresse",
                "Bonjour " + displayName + ",\n\n"
                        + "Quelqu'un vient d'essayer de créer un compte Floorlight avec votre adresse, qui en a déjà un.\n"
                        + "Si c'était vous, connectez-vous simplement ; en cas d'oubli, utilisez « Mot de passe oublié » :\n\n"
                        + properties.publicUrl() + "/forgot-password"
                        + "\n\nSinon, aucune action n'est nécessaire : votre compte n'a pas été modifié.");
    }

    @Override
    public void sendPasswordReset(String email, String displayName, String token) {
        send(
                email,
                "Floorlight — réinitialisation du mot de passe",
                "Bonjour " + displayName + ",\n\n"
                        + "Pour choisir un nouveau mot de passe, ouvrez ce lien (valable 30 minutes, une seule fois) :\n\n"
                        + link("/reset-password", token)
                        + "\n\nToutes vos sessions ouvertes seront fermées. Si vous n'avez rien demandé, ignorez ce message :"
                        + " votre mot de passe actuel reste valable.");
    }

    @Override
    public void sendInvitation(String email, String displayName, String token) {
        send(
                email,
                "Floorlight — votre compte collaborateur",
                "Bonjour " + displayName + ",\n\n"
                        + "Un administrateur vous a créé un compte collaborateur sur Floorlight.\n"
                        + "Choisissez votre mot de passe en ouvrant ce lien (valable 72 heures) :\n\n"
                        + link("/accept-invitation", token));
    }

    @Override
    public void sendAccountLockedAlert(String email, String displayName, Duration lockDuration) {
        send(
                email,
                "Floorlight — compte temporairement verrouillé",
                "Bonjour " + displayName + ",\n\n"
                        + "Après plusieurs tentatives de connexion échouées, votre compte est verrouillé pendant "
                        + lockDuration.toMinutes() + " minutes.\n"
                        + "Si ce n'était pas vous, changez votre mot de passe dès que possible :\n\n"
                        + properties.publicUrl() + "/forgot-password");
    }

    private String link(String path, String token) {
        return properties.publicUrl() + path + "#token=" + token;
    }

    private void send(String recipient, String subject, String body) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(properties.from());
        message.setTo(recipient);
        message.setSubject(subject);
        message.setText(body + SIGNATURE);
        // Le correlation-id suit l'e-mail dans le fil d'envoi : l'éventuelle erreur reste rattachée à la requête
        Map<String, String> logContext = MDC.getCopyOfContextMap();
        Runnable delivery = () -> taskExecutor.execute(() -> {
            if (logContext != null) {
                MDC.setContextMap(logContext);
            }
            try {
                deliver(message);
            } finally {
                MDC.clear();
            }
        });
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    delivery.run();
                }
            });
        } else {
            delivery.run();
        }
    }

    private void deliver(SimpleMailMessage message) {
        try {
            mailSender.send(message);
        } catch (MailException exception) {
            // Le message d'une erreur SMTP peut contenir l'adresse : on ne journalise que sa nature.
            LOGGER.atError()
                    .addKeyValue("subject", message.getSubject())
                    .addKeyValue("errorType", exception.getClass().getSimpleName())
                    .log("Envoi d'un e-mail impossible : l'utilisateur pourra en redemander un");
        }
    }
}
