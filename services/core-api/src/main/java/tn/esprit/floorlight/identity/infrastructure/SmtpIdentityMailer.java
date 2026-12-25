package tn.esprit.floorlight.identity.infrastructure;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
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
    /** Date d'une connexion, à l'heure de Tunis (fuseau par défaut de la plateforme). */
    private static final DateTimeFormatter AT_FORMAT =
            DateTimeFormatter.ofPattern("dd/MM/yyyy à HH:mm").withZone(ZoneId.of("Africa/Tunis"));

    private static final String SIGNATURE = "\n\n— Floorlight, simulateur de salle de marché pédagogique."
            + "\nSimulation éducative : aucun conseil en investissement.";

    private final JavaMailSender mailSender;
    private final TaskExecutor taskExecutor;
    private final MailProperties properties;
    private final MailLinkBase linkBase;

    SmtpIdentityMailer(
            JavaMailSender mailSender,
            @Qualifier("identityMailExecutor") TaskExecutor taskExecutor,
            MailProperties properties,
            MailLinkBase linkBase) {
        this.mailSender = mailSender;
        this.taskExecutor = taskExecutor;
        this.properties = properties;
        this.linkBase = linkBase;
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
                        + linkBase.current() + "/forgot-password"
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
                        + invitationLink(token));
    }

    @Override
    public String invitationLink(String token) {
        return link("/accept-invitation", token);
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
                        + linkBase.current() + "/forgot-password");
    }

    @Override
    public void sendAccountLinkConfirmation(String email, String displayName, String providerLabel, String token) {
        send(
                email,
                "Floorlight — confirmez la liaison avec " + providerLabel,
                "Bonjour " + displayName + ",\n\n"
                        + "Une demande veut relier un compte " + providerLabel + " à votre compte Floorlight.\n"
                        + "Si c'est vous, confirmez en ouvrant ce lien (valable 24 heures) :\n\n"
                        + link("/link-account", token)
                        + "\n\nSinon, ignorez ce message : rien n'est relié tant que le lien n'est pas ouvert.");
    }

    @Override
    public void sendAccountLinkedNotice(String email, String displayName, String providerLabel) {
        send(
                email,
                "Floorlight — compte " + providerLabel + " relié",
                "Bonjour " + displayName + ",\n\n"
                        + "Un compte " + providerLabel + " est désormais relié à votre compte Floorlight : vous pouvez"
                        + " vous connecter avec lui.\n"
                        + "Si ce n'est pas vous, déliez-le dans Profil › Comptes reliés et changez votre mot de passe :\n\n"
                        + linkBase.current() + "/profile");
    }

    @Override
    public void sendEmailChangeConfirmation(String newEmail, String displayName, String token) {
        send(
                newEmail,
                "Floorlight — confirmez votre nouvelle adresse",
                "Bonjour " + displayName + ",\n\n"
                        + "Pour que cette adresse remplace l'actuelle sur votre compte Floorlight, ouvrez ce lien"
                        + " (valable 24 heures) :\n\n"
                        + link("/confirm-email-change", token)
                        + "\n\nSi vous n'avez rien demandé, ignorez ce message : l'adresse actuelle reste en place.");
    }

    @Override
    public void sendEmailChangeNotice(String oldEmail, String displayName, String newEmailHint) {
        send(
                oldEmail,
                "Floorlight — changement d'adresse demandé",
                "Bonjour " + displayName + ",\n\n"
                        + "Un changement d'adresse vers " + newEmailHint + " a été demandé sur votre compte. Il n'aura"
                        + " lieu qu'une fois confirmé depuis la nouvelle adresse.\n"
                        + "Si ce n'est pas vous, changez votre mot de passe dès maintenant :\n\n"
                        + linkBase.current() + "/forgot-password");
    }

    @Override
    public void sendNewLoginAlert(String email, String displayName, String deviceLabel, Instant at) {
        send(
                email,
                "Floorlight — nouvelle connexion à votre compte",
                "Bonjour " + displayName + ",\n\n"
                        + "Une connexion à votre compte vient d'avoir lieu depuis un appareil que nous ne connaissions"
                        + " pas : " + deviceLabel + ", le " + AT_FORMAT.format(at) + " (heure de Tunis).\n"
                        + "Si c'est vous, rien à faire. Sinon, changez votre mot de passe et activez la double"
                        + " authentification :\n\n"
                        + linkBase.current() + "/profile");
    }

    @Override
    public void sendTotpChangedAlert(String email, String displayName, boolean isEnabled) {
        send(
                email,
                isEnabled
                        ? "Floorlight — double authentification activée"
                        : "Floorlight — double authentification désactivée",
                "Bonjour " + displayName + ",\n\n"
                        + (isEnabled
                                ? "La double authentification est désormais active sur votre compte : un code vous"
                                        + " sera demandé à chaque connexion.\n"
                                : "La double authentification vient d'être désactivée sur votre compte.\n")
                        + "Si ce n'est pas vous, changez votre mot de passe dès maintenant :\n\n"
                        + linkBase.current() + "/forgot-password");
    }

    private String link(String path, String token) {
        return linkBase.current() + path + "#token=" + token;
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
