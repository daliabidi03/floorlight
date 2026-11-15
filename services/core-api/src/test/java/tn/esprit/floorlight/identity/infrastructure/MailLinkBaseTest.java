package tn.esprit.floorlight.identity.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Les liens d'un e-mail partent de l'adresse de la page, si elle est permise (demande du 14/11/2026). */
class MailLinkBaseTest {

    private static final String LOCAL = "https://localhost:5443";
    private static final String TUNNEL = "https://3c3cp945-5443.eun1.devtunnels.ms";

    private final MailLinkBase linkBase = new MailLinkBase(
            new MailProperties(LOCAL + "/", "floorlight@exemple.test"),
            new OidcProperties(LOCAL, List.of(TUNNEL + "/"), Map.of()));

    @AfterEach
    void forgetRequest() {
        RequestContextHolder.resetRequestAttributes();
    }

    private static void requestFrom(String pageOrigin) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        if (pageOrigin != null) {
            request.addHeader(MailLinkBase.PAGE_ORIGIN, pageOrigin);
        }
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @Test
    void aRequestFromThePermittedTunnelGetsLinksToTheTunnel() {
        requestFrom(TUNNEL);

        assertThat(linkBase.current()).isEqualTo(TUNNEL);
    }

    @Test
    void anyOtherAddressOrNoRequestGetsTheDefaultAddress() {
        requestFrom("https://ailleurs.example");
        assertThat(linkBase.current()).isEqualTo(LOCAL);

        requestFrom(null);
        assertThat(linkBase.current()).isEqualTo(LOCAL);

        RequestContextHolder.resetRequestAttributes();
        assertThat(linkBase.current()).isEqualTo(LOCAL);
    }

    @Test
    void theConfirmationLinkOfAnEmailStartsFromThePageAddress() {
        JavaMailSender sender = mock(JavaMailSender.class);
        SmtpIdentityMailer mailer = new SmtpIdentityMailer(
                sender, new SyncTaskExecutor(), new MailProperties(LOCAL, "floorlight@exemple.test"), linkBase);
        requestFrom(TUNNEL);

        mailer.sendEmailVerification("eleve@exemple.test", "Élève", "jeton-123");

        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(sent.capture());
        assertThat(sent.getValue().getText())
                .contains(TUNNEL + "/verify-email#token=jeton-123")
                .doesNotContain(LOCAL);
    }
}
